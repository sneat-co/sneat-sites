import { kinds, nextRun } from '../public/daily/settings/plan.js';
import { metadataClient } from './discovery.js';

export const spacing = 15 * 60000;
const batchSize = 4;
const weights = { high: 2, normal: 1, low: 0 };

function schedule(source, plan) {
  // Global lastRun is the time of any batch. It cannot suppress the next
  // occurrence of a different source or a scan that ran across midnight.
  const { days, time } = source.time ? source : plan;
  return { days, time };
}

function following(source, plan, now) {
  return Date.parse(nextRun(schedule(source, plan), now));
}

// Keep one progress entry per configured source, never an org inventory.
// A cursor refers to a page of eligible names and an offset within that page.
export function queue(before, plan, now) {
  return kinds.flatMap(kind => plan[kind].map(source => {
    const { name, paused } = source;
    const old = before[kind].find(s => s.name === name);
    const previous = before.work?.find(w => w.name === name);
    const changed = !old || !before.enabled || old.paused || !previous?.due
      || JSON.stringify([schedule(old, before).days, schedule(old, before).time])
        !== JSON.stringify([schedule(source, plan).days, schedule(source, plan).time]);
    const due = !plan.enabled || paused ? null : changed ? following(source, plan, now) : previous.due;
    return {
      name, kind, due, priority: source.priority,
      pending: previous?.pending || plan.pending?.includes(name) || false,
      canonical: previous?.canonical,
      page: previous?.page || 1, offset: previous?.offset || 0,
    };
  }));
}

export function nextBatch(plan, now) {
  const due = plan.work.filter(w => w.due).map(w => w.due);
  if (!plan.enabled || !due.length) return null;
  let earliest = Math.max(Math.min(...due), plan.lastRun ? Date.parse(plan.lastRun) + spacing : 0);
  if (plan.used >= plan.budget || plan.batches >= 96) earliest = Math.max(earliest, tomorrow(now));
  return new Date(earliest).toISOString();
}

export function tomorrow(now) {
  const d = new Date(now);
  return d.setUTCHours(24, 0, 0, 0);
}

export async function batch(plan, now, env, { manual = false, update } = {}) {
  const client = metadataClient(env);
  // Weight breaks ties and advances priority sources, but an older queued
  // source eventually wins even against a very large high-priority org.
  const rank = item => (manual ? now : item.due) - spacing * weights[item.priority];
  const due = plan.work.filter(w => manual
    ? plan[w.kind].some(item => item.name === w.name && !item.paused)
    : w.due && w.due <= now).sort((a, b) => rank(a) - rank(b));
  const ignored = new Set(plan.repositories.map(repo => repo.name.toLowerCase()));
  const targets = [];
  let discovery = false;
  let attempts = 0;
  let failures = 0;
  let remaining = 0;
  for (const work of due) {
    const org = work.kind === 'organizations';
    if (attempts === batchSize || (org && discovery)) {
      remaining += org ? batchSize : 1;
      continue;
    }
    const source = plan[work.kind].find(item => item.name === work.name);
    // A one-off run does not consume any future scheduled occurrence.
    if (!manual) work.due = following(source, plan, now);
    try {
      if (org) {
        discovery = true;
        update?.({ stage: 'discovery', name: work.name });
        const { names, more } = await client.discover(work.name, work.page);
        while (work.offset < names.length && attempts < batchSize) {
          const name = names[work.offset++];
          if (!ignored.has(name.toLowerCase())) {
            attempts++;
            targets.push({ repo: name, work, page: work.page, offset: work.offset - 1 });
          }
        }
        if (work.offset < names.length || more) {
          remaining += names.length - work.offset + (more ? batchSize : 0);
          if (!manual) work.due = now + spacing;
          if (work.offset >= names.length) {
            work.page++;
            work.offset = 0;
          }
        } else {
          work.page = 1;
          work.offset = 0;
        }
      } else {
        attempts++;
        if (work.pending) update?.({ stage: 'discovery', name: work.name });
        const name = work.pending ? await client.repository(work.name) : work.canonical || work.name;
        if (!name) throw Error('Unavailable');
        work.canonical = name;
        targets.push({ repo: name, work });
      }
      work.pending = false;
    } catch {
      failures++;
    }
  }
  return { targets, failures, remaining };
}

// An organization cursor can only represent a continuous prefix. If a member
// was deferred, resume there. Later successes can be reused by the report.
export function deferTargets(targets, deferred, manual) {
  const retries = new Map();
  for (const { repo, work, page, offset } of targets) {
    if (!deferred.has(repo)) continue;
    if (!retries.has(work)) {
      if (page !== undefined) Object.assign(work, { page, offset });
      retries.set(work, deferred.get(repo));
    } else {
      retries.set(work, Math.max(retries.get(work), deferred.get(repo)));
    }
  }
  if (!manual) {
    for (const [work, retryAt] of retries) work.due = retryAt;
  }
}
