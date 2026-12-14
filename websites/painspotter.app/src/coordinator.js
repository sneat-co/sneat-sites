import { scanFeed } from './scan.js';
import { defaults } from '../public/daily/settings/plan.js';
import { batch, deferTargets, nextBatch, queue, spacing, tomorrow } from './batches.js';
import { refresh } from './report.js';
import { githubSamples } from './github-samples.js';
import { CollectorDeferred, moduleRecheck, scoutiosCollector } from './scoutios.js';

const iso = now => new Date(now).toISOString();
const day = now => iso(now).slice(0, 10);
const empty = {
  revision: 0, enabled: false, repositories: [], organizations: [], days: [], time: '', budget: null,
  nextRun: null, lastRun: null, status: 'never', work: [],
};

// All requests reaching this object have passed the operator gate. No endpoint
// exposes the secondary cache, internal retries, or provider credentials.
export class GitHubHarvester {
  constructor(ctx, env, { contentProvider } = {}) {
    this.ctx = ctx;
    this.env = env;
    this.collector = scoutiosCollector(env.SCOUTIOS);
    this.contentProvider = contentProvider ?? githubSamples(this.collector.sample);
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

  progress(plan) {
    return plan.work.filter(w => w.kind === 'organizations').map(({ name, page, offset }) => ({ name, page, offset }));
  }

  view(plan) {
    const { work, expires, date, ...publicPlan } = plan;
    // A previous isolate may have stopped mid-run. Only a live feed can
    // support a running status. The reservation still counts toward quota.
    if (publicPlan.status === 'running' && !this.active) publicPlan.status = 'failed';
    return Response.json({
      ...publicPlan, app: Boolean(this.env.GITHUB_APP_ID && this.env.GITHUB_INSTALLATION_ID && this.env.GITHUB_PRIVATE_KEY),
      progress: this.progress(plan),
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
    if (new URL(request.url).pathname === '/scan') {
      if (request.method === 'GET') return this.active?.subscribe() ?? new Response(null, { status: 204 });
      const { revision } = await request.json();
      const now = Date.now();
      const plan = await this.current(now);
      const reject = (status, error, retryAt) => Response.json({ error, retryAt }, { status });
      if (plan.revision !== revision) return reject(409, 'conflict');
      if (this.active) return reject(409, 'running');
      if (![...plan.repositories, ...plan.organizations].some(s => !s.paused)) return reject(422, 'sources');
      if (!plan.budget) return reject(422, 'budget');
      if (plan.used >= plan.budget || plan.batches >= 96) return reject(429, 'limit', iso(tomorrow(now)));
      const ready = Date.parse(plan.lastRun) + spacing;
      if (ready > now) return reject(429, 'cooldown', iso(ready));
      const feed = scanFeed('manual', iso(now));
      const response = feed.subscribe();
      // Keep completing the batch if a browser disconnects. Never retry a POST.
      this.ctx.waitUntil(this.run(plan, now, feed, true));
      return response;
    }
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
    if (Date.parse(plan.nextRun) > now) {
      await store.setAlarm(Date.parse(plan.nextRun));
      return;
    }
    if (plan.used >= plan.budget || plan.batches >= 96) {
      plan.nextRun = nextBatch(plan, now);
      await this.schedule(plan);
      return;
    }
    if (this.active) {
      // A manual preflight may finish without claiming or persisting a batch.
      const fallback = now + spacing;
      await store.setAlarm(plan.expires ? Math.min(plan.expires, fallback) : fallback);
      return;
    }
    await this.run(plan, now, scanFeed('scheduled', iso(now)), false);
  }

  async run(plan, now, feed, manual) {
    this.active = feed;
    let result;
    try {
      const available = await this.collector.availability().catch(() => null);
      if (available === true) {
        result = await this.execute(plan, now, feed.update, manual);
      } else {
        result = await this.ctx.blockConcurrencyWhile(async () => {
          const clock = Date.now();
          const current = await this.current(clock);
          if (current.revision !== plan.revision || current.lastRun !== plan.lastRun) {
            return { status: 'cancelled', revision: current.revision };
          }
          if (current.enabled && (!manual || Date.parse(current.nextRun) <= clock)) {
            // Preserve due sources and budgets. Recheck infrequently so waking
            // on an overdue source cannot spin while collection is paused.
            const backoff = available === false ? moduleRecheck : spacing;
            current.nextRun = iso(clock + backoff);
            await this.schedule(current);
          }
          return { status: available === false ? 'module-paused' : 'module-unavailable',
            revision: current.revision, nextRun: current.nextRun };
        });
      }
    } finally {
      feed.update({ stage: 'complete', status: 'failed', ...result });
      this.active = null;
    }
  }

  async execute(plan, now, update, manual) {
    const store = this.ctx.storage;
    const preparation = await this.ctx.blockConcurrencyWhile(async () => {
      const current = await this.current(Date.now());
      if (current.revision !== plan.revision || current.lastRun !== plan.lastRun) {
        return { cancelled: true, revision: current.revision };
      }
      const prior = plan.expires > now ? await store.get('candidates') || [] : [];
      // Reserve the highest possible cost before provider I/O. Pausing or
      // changing settings cannot reclaim potentially spent inputs or batches.
      const available = plan.budget - plan.used;
      const reserved = Math.min(60, available);
      plan.used += reserved;
      plan.batches++;
      plan.lastRun = iso(now);
      plan.status = 'running';
      plan.nextRun = plan.enabled ? iso(now + spacing) : null;
      await this.schedule(plan);
      return { prior, available, reserved };
    });
    if (preparation.cancelled) return { status: 'cancelled', revision: preparation.revision };
    const { prior, available, reserved } = preparation;

    let report;
    let attempted = 0;
    let more = false;
    let targets = [];
    const deferred = new Map();
    const pausedSources = new Set();
    try {
      const { targets: selected, failures, remaining } = await batch(plan, now, this.env, { manual, update });
      targets = selected;
      const repos = targets.map(({ repo }) => repo);
      more = remaining > 0;
      const failed = [];
      plan.status = failures ? 'partial' : 'success';
      if (repos.length) {
        // Spread the available AI quota over the outstanding work.
        const limit = manual ? reserved : Math.min(reserved, Math.ceil(available / (1 + Math.ceil(remaining / 4))));
        const embedBatch = async items => {
          if (Date.now() >= tomorrow(now)) throw Error('Day changed');
          attempted += items.length;
          try {
            return await this.collector.embed(items);
          } catch (error) {
            if (error instanceof CollectorDeferred) attempted -= items.length;
            throw error;
          }
        };
        report = await refresh(this.env, repos, now, {
          prior, limit, update, provider: this.contentProvider, embedBatch,
          failed(repo, error) {
            failed.push(repo);
            if (error instanceof CollectorDeferred) {
              deferred.set(repo, error.retryAt);
              if (error.modulePaused) pausedSources.add(repo);
            }
          },
          deferEmbedding(error) {
            if (!(error instanceof CollectorDeferred)) return false;
            for (const repo of repos) {
              if (!failed.includes(repo)) deferred.set(repo, error.retryAt);
            }
            return true;
          },
        });
        if (failed.length || deferred.size) plan.status = 'partial';
      } else if (failures) plan.status = 'failed';
    } catch (error) {
      const modulePaused = (error instanceof CollectorDeferred && error.modulePaused)
        || (targets.length > 0 && targets.every(({ repo }) => pausedSources.has(repo)));
      plan.status = modulePaused ? 'module-paused' : 'failed';
    }

    return this.ctx.blockConcurrencyWhile(async () => {
      const current = await this.current(Date.now());
      if (current.revision !== plan.revision || current.lastRun !== plan.lastRun) {
        return { status: 'cancelled', revision: current.revision };
      }
      plan.used -= reserved - attempted;
      if (deferred.size) {
        deferTargets(targets, deferred, manual);
        if (!manual) more = true;
      }
      const changes = [];
      let published;
      if (Date.now() >= tomorrow(now)) {
        plan.status = 'cancelled';
        delete plan.expires;
        changes.push(store.delete('candidates'));
      } else if (report) {
        try {
          update({ stage: 'publishing' });
          await report.publish();
          published = report.report;
          if (plan.enabled && report.candidates.length) {
            plan.expires = tomorrow(now);
            changes.push(store.put('candidates', report.candidates));
          }
        } catch {
          plan.status = 'failed';
        }
      }
      plan.nextRun = nextBatch(plan, now);
      await this.schedule(plan, changes);
      return { status: plan.status, report: published, more, used: plan.used, batches: plan.batches,
        nextRun: plan.nextRun, revision: plan.revision, inputs: attempted, progress: this.progress(plan) };
    });
  }
}
