import { defaults } from '../public/daily/settings/plan.js';
import { batch, nextBatch, queue, spacing, tomorrow } from './batches.js';
import { refresh } from './report.js';

const iso = now => new Date(now).toISOString();
const day = now => iso(now).slice(0, 10);
const empty = {
  revision: 0, enabled: false, repositories: [], organizations: [], days: [], time: '', budget: null,
  nextRun: null, lastRun: null, status: 'never', work: [],
};

// All requests reaching this object have passed the operator gate. No endpoint
// exposes the secondary cache, internal retries, or provider credentials.
export class GitHubHarvester {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async current(now) {
    const record = await this.ctx.storage.get('settings');
    const plan = { ...empty, ...record };
    if (record && !record.organizations) {
      // Old configuration had no operator-selected budget. Require opt-in.
      plan.repositories = record.repositories.map(defaults);
      plan.enabled = false;
      plan.nextRun = null;
    }
    if (plan.date !== day(now)) {
      plan.date = day(now);
      plan.used = 0;
      plan.batches = 0;
    }
    return plan;
  }

  view(plan) {
    const { work, expires, date, ...publicPlan } = plan;
    return Response.json({
      ...publicPlan, app: Boolean(this.env.GITHUB_APP_ID && this.env.GITHUB_INSTALLATION_ID && this.env.GITHUB_PRIVATE_KEY),
      progress: work.filter(w => w.kind === 'organizations').map(({ name, page, offset }) => ({ name, page, offset })),
    });
  }

  async schedule(plan, changes = []) {
    const store = this.ctx.storage;
    const alarms = [plan.expires, plan.nextRun && Date.parse(plan.nextRun)].filter(Boolean);
    // Consecutive storage writes in the same turn commit atomically.
    await Promise.all([
      ...changes, store.put('settings', plan),
      alarms.length ? store.setAlarm(Math.min(...alarms)) : store.deleteAlarm(),
    ]);
  }

  async fetch(request) {
    if (request.method === 'GET') return this.view(await this.current(Date.now()));
    const changes = await request.json();
    const now = Date.now();
    const before = await this.current(now);
    if (changes.revision !== before.revision) return Response.json({ error: 'conflict' }, { status: 409 });
    const plan = { ...before, ...changes, revision: before.revision + 1 };
    if (before.status === 'running') plan.status = 'cancelled';
    plan.work = queue(before, plan, now);
    delete plan.pending;
    plan.nextRun = nextBatch(plan, now);
    delete plan.expires;
    await this.schedule(plan, [this.ctx.storage.delete('candidates')]);
    return this.view(plan);
  }

  async alarm() {
    const now = Date.now();
    const store = this.ctx.storage;
    const plan = await this.current(now);
    if (plan.expires && plan.expires <= now) {
      delete plan.expires;
      // Cleanup gets its own wake-up, including when a batch is due now.
      await this.schedule(plan, [store.delete('candidates')]);
      return;
    }
    if (!plan.enabled || !plan.nextRun) return;
    if (Date.parse(plan.nextRun) > now || plan.used >= plan.budget || plan.batches >= 96) {
      plan.nextRun = nextBatch(plan, now);
      await this.schedule(plan);
      return;
    }
    const prior = plan.expires ? await store.get('candidates') || [] : [];
    // Reserve the highest possible cost before provider I/O. Pausing or
    // changing settings cannot reclaim potentially spent inputs or batches.
    const available = plan.budget - plan.used;
    const reserved = Math.min(60, available);
    plan.used += reserved;
    plan.batches++;
    plan.lastRun = iso(now);
    plan.status = 'running';
    plan.nextRun = iso(now + spacing);
    await this.schedule(plan);

    let report;
    let attempted = 0;
    try {
      const { repos, failures, remaining } = await batch(plan, now, this.env);
      const failed = [];
      plan.status = failures ? 'partial' : 'success';
      if (repos.length) {
        // Spread the available AI quota over the outstanding work.
        const limit = Math.min(reserved, Math.ceil(available / (1 + Math.ceil(remaining / 4))));
        const AI = { run: (model, input) => {
          if (Date.now() >= tomorrow(now)) throw Error('Day changed');
          attempted += input.text.length;
          return this.env.AI.run(model, input);
        } };
        report = await refresh({ REPORT: this.env.REPORT, AI }, repos, now, fetch, { prior, limit, failed });
        if (failed.length) plan.status = 'partial';
      } else if (failures) plan.status = 'failed';
    } catch {
      plan.status = 'failed';
    }

    await this.ctx.blockConcurrencyWhile(async () => {
      const current = await this.current(Date.now());
      if (current.revision !== plan.revision || current.lastRun !== plan.lastRun || !current.enabled) return;
      plan.used -= reserved - attempted;
      const changes = [];
      if (Date.now() >= tomorrow(now)) {
        plan.status = 'cancelled';
        delete plan.expires;
        changes.push(store.delete('candidates'));
      } else if (report) {
        try {
          await report.publish();
          if (report.candidates.length) {
            plan.expires = tomorrow(now);
            changes.push(store.put('candidates', report.candidates));
          }
        } catch {
          plan.status = 'failed';
        }
      }
      plan.nextRun = nextBatch(plan, now);
      await this.schedule(plan, changes);
    });
  }
}
