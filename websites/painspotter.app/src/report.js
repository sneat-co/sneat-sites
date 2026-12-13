import { parseSources } from '../public/github/evidence.js';
import { harvest, maxIssues, week } from './harvest.js';
import { cluster, labels, maxGroups } from './cluster.js';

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
  const projects = new Set();
  const groups = snapshot.groups.map(({ label, links }) => {
    check(labels.has(label) && Array.isArray(links) && links.length >= 1 && links.length <= 10);
    const valid = [];
    for (const { ref, date } of links) {
      check(typeof ref === 'string' && !ref.includes(','));
      const [source] = parseSources('#sources=' + ref, true);
      projects.add(source.project.toLowerCase());
      check(projects.size <= 3 && !seen.has(source.issue.toLowerCase()));
      if (repositories) check(repositories.includes(source.project));
      seen.add(source.issue.toLowerCase());
      const time = timestamp(date);
      check(time <= generated && time > generated - week);
      if (time > now - week) valid.push({ ref, date });
    }
    return { label, links: valid };
  }).filter(group => group.links.length);
  check(seen.size <= maxIssues);
  return { generated: snapshot.generated, groups };
}

export async function readReport(env, now) {
  const stored = await env.REPORT.get(key, 'json');
  return stored === null ? null : projectReport(stored, now);
}

export async function refresh(env, repositories, now, request = fetch) {
  const generated = new Date(now).toISOString();
  const samples = await harvest(repositories, now, request);
  const groups = await cluster(samples, env.AI);
  const report = projectReport({ generated, groups }, now, repositories);
  return {
    publish: () => env.REPORT.put(key, JSON.stringify(report), { expirationTtl: week / 1000 }),
  };
}
