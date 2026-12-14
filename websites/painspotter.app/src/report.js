import { parseSources } from '../public/github/references.js';
import { maxCandidates, week } from './harvest.js';
import { harvestGitHub } from './github-samples.js';
import { embed, group, labels, maxGroups } from './cluster.js';

const key = 'daily:github:v1';

function check(condition) {
  if (!condition) throw Error('Invalid public report');
}

function timestamp(date) {
  const ms = Date.parse(date);
  check(Number.isFinite(ms) && new Date(ms).toISOString() === date);
  return ms;
}

// Reconstruct the public response from allowed fields. A broken or stale
// snapshot must never expose arbitrary KV contents or expired evidence.
export function projectReport(snapshot, now, repositories) {
  const generated = timestamp(snapshot.generated);
  check(generated <= now && Array.isArray(snapshot.groups) && snapshot.groups.length <= maxGroups);
  const seen = new Set();
  const groups = snapshot.groups.map(({ label, links }) => {
    check(labels.has(label) && Array.isArray(links) && links.length >= 1 && links.length <= 10);
    const valid = [];
    for (const { ref, date } of links) {
      check(typeof ref === 'string' && !ref.includes(','));
      const [source] = parseSources('#sources=' + ref, true);
      check(!seen.has(source.issue.toLowerCase()));
      if (repositories) check(repositories.includes(source.project));
      seen.add(source.issue.toLowerCase());
      const time = timestamp(date);
      check(time <= generated && time > generated - week);
      if (time > now - week) valid.push({ ref, date });
    }
    return { label, links: valid };
  }).filter(group => group.links.length);
  check(seen.size <= maxCandidates);
  return { generated: snapshot.generated, groups };
}

export async function readReport(env, now) {
  const stored = await env.REPORT.get(key, 'json');
  return stored === null ? null : projectReport(stored, now);
}

export async function refresh(env, repositories, now, { prior = [], limit = maxCandidates, failed, update, provider, embedBatch, deferEmbedding }) {
  const generated = new Date(now).toISOString();
  let failures = 0;
  const samples = await harvestGitHub(repositories, now, { provider, update, failed: failed && ((repo, error) => {
    failures++;
    failed(repo, error);
  }) });
  if (failures === repositories.length) throw Error('All sources failed');
  const entries = new Map();
  const id = ref => ref.split('/').slice(0, 3).join('/').toLowerCase();
  for (const item of prior) {
    if (Date.parse(item.link.date) > now - week) entries.set(id(item.link.ref), item);
  }
  const inputs = samples.filter(({ source }) => !entries.has(id(source.project + '/' + source.number)));
  update?.({ stage: 'grouping' });
  const fresh = await embed(inputs, embedBatch, limit, deferEmbedding);
  for (const item of fresh) entries.set(id(item.link.ref), item);
  const candidates = [...entries.values()].slice(-maxCandidates);
  const allowed = repositories.concat(prior.map(c => c.link.ref.split('/').slice(0, 2).join('/')));
  const report = projectReport({ generated, groups: group(candidates) }, now, allowed);
  return {
    candidates, used: fresh.length, report,
    publish: () => env.REPORT.put(key, JSON.stringify(report), { expirationTtl: week / 1000 }),
  };
}
