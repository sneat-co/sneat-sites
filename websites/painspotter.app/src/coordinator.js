import { nextRun } from '../public/daily/settings/plan.js';
import { refresh } from './report.js';

const empty = {
  revision: 0, enabled: false, repositories: [], days: [], time: '',
  nextRun: null, lastRun: null, status: 'never',
};

// Internal, single-instance coordinator. The Worker authenticates and validates
// all user requests before forwarding them, including settings reads.
export class GitHubHarvester {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async current() {
    return await this.ctx.storage.get('settings') ?? empty;
  }

  async schedule(plan, now) {
    plan.nextRun = plan.enabled ? nextRun(plan, now) : null;
    const store = this.ctx.storage;
    // Cloudflare commits consecutive storage writes in the same turn atomically.
    await Promise.all([
      store.put('settings', plan),
      plan.nextRun ? store.setAlarm(Date.parse(plan.nextRun)) : store.deleteAlarm(),
    ]);
  }

  async fetch(request) {
    if (request.method === 'GET') return Response.json(await this.current());
    const changes = await request.json();
    const before = await this.current();
    if (changes.revision !== before.revision) return Response.json({ error: 'conflict' }, { status: 409 });
    const plan = { ...before, ...changes, revision: before.revision + 1 };
    if (before.status === 'running') plan.status = 'cancelled';
    await this.schedule(plan, Date.now());
    return Response.json(plan);
  }

  async alarm() {
    const plan = await this.current();
    const now = Date.now();
    if (!plan.enabled || !plan.nextRun) return;
    if (Date.parse(plan.nextRun) > now) {
      await this.ctx.storage.setAlarm(Date.parse(plan.nextRun));
      return;
    }

    // Claim this date and arm the next one before leaving the storage gate.
    plan.lastRun = new Date(now).toISOString();
    plan.status = 'running';
    await this.schedule(plan, now);
    let report;
    try {
      report = await refresh(this.env, plan.repositories, now);
    } catch {
      // Upstream errors can contain private headers or issue text.
    }

    // Allow edits during GitHub/AI work, then serialize only the final publish
    // with changes to the plan. A pause or edit invalidates in-flight results.
    await this.ctx.blockConcurrencyWhile(async () => {
      const current = await this.current();
      if (current.revision !== plan.revision || current.lastRun !== plan.lastRun || !current.enabled) return;
      current.status = 'failed';
      if (report) {
        try {
          await report.publish();
          current.status = 'success';
        } catch {
          // A failed publish keeps the previous snapshot.
        }
      }
      await this.ctx.storage.put('settings', current);
    });
  }
}
