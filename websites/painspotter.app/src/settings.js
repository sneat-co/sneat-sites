import { metadataClient } from './discovery.js';
import { limits, kinds, organization, repository, validTime } from '../public/daily/settings/plan.js';

const session = 'https://api.sneat.cloud/v0/riposter/session';

async function operator(request, send) {
  const token = request.headers.get('Authorization');
  if (!token || token.length > 8192 || !/^Bearer [^\s,]+$/i.test(token)) return 401;
  const result = await send(session, {
    headers: { Authorization: token }, redirect: 'manual', signal: AbortSignal.timeout(10000),
  });
  if (result.status === 401 || result.status === 403) return result.status;
  if (!result.ok) return 503;
  const data = await result.json();
  if (data?.ok !== true || data?.mode !== 'firestore' || typeof data?.user?.uid !== 'string'
      || !data.user.uid.trim() || data.roles?.isOperator !== true) return 403;
  return 200;
}

function validDays(days) {
  return Array.isArray(days) && days.length <= 7 && new Set(days).size === days.length
    && days.every(day => Number.isInteger(day) && day >= 0 && day <= 6);
}

function source(item, normalise) {
  if (!item || Object.keys(item).length !== 5) return null;
  const { paused, priority, days, time } = item;
  const name = normalise(item.name);
  if (!name || typeof paused !== 'boolean' || !['high', 'normal', 'low'].includes(priority)
    || !validDays(days) || (days.length ? !validTime(time) : time !== '')) return null;
  return { name, paused, priority, days, time };
}

export function validate(data) {
  if (!data || !Number.isSafeInteger(data.revision) || data.revision < 0
      || typeof data.enabled !== 'boolean') return null;
  const { revision, enabled, days, time, budget } = data;
  // Pausing needs neither draft fields nor a working GitHub connection.
  if (!enabled && Object.keys(data).length === 2) return { enabled, revision };
  if (Object.keys(data).length !== 7 || !validDays(days) || (time !== '' && !validTime(time))
      || (budget !== null && (!Number.isInteger(budget) || budget < 1 || budget > 300))) return null;
  const plan = { enabled, revision, days, time, budget };
  for (const kind of kinds) {
    if (!Array.isArray(data[kind]) || data[kind].length > limits[kind]) return null;
    const items = data[kind].map(item => source(item, kind === 'repositories' ? repository : organization));
    if (items.some(item => !item) || new Set(items.map(item => item.name.toLowerCase())).size !== items.length) return null;
    plan[kind] = items;
  }
  if (enabled && (!days.length || !time || !budget || !kinds.some(k => plan[k].some(s => !s.paused)))) return null;
  return plan;
}

async function readPlan(request, scan = false) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '') || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let input = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 49152) {
      await reader.cancel();
      return null;
    }
    input += decoder.decode(value, { stream: true });
  }
  try {
    const body = JSON.parse(input + decoder.decode());
    if (!scan) return validate(body);
    return body && Object.keys(body).length === 1 && Number.isSafeInteger(body.revision) && body.revision >= 0
      ? { revision: body.revision } : null;
  } catch {
    return null;
  }
}

export async function settings(request, env, send = fetch) {
  const fail = (status, error, index) => Response.json({ error, index }, { status });
  try {
    const status = await operator(request, send);
    if (status !== 200) return fail(status, 'access');
    const stub = env.HARVESTER.getByName('public-github');
    if (new URL(request.url).pathname === '/api/daily/scan') {
      const scan = 'https://internal/scan';
      if (request.method === 'GET') return await stub.fetch(scan);
      const input = await readPlan(request, true);
      if (!input) return fail(400, 'settings');
      return await stub.fetch(scan, { method: 'POST', body: JSON.stringify(input) });
    }
    const endpoint = 'https://internal/settings';
    if (request.method === 'GET') return await stub.fetch(endpoint);
    const plan = await readPlan(request);
    if (!plan) return fail(400, 'settings');
    if (plan.repositories) {
      // Only additions need verification. Large imports are checked in paced
      // batches to avoid exhausting the anonymous GitHub quota during setup.
      const current = await (await stub.fetch(endpoint)).json();
      if (current.revision !== plan.revision) return fail(409, 'conflict');
      const added = kinds.flatMap(kind => plan[kind].flatMap((item, index) =>
        current[kind].some(old => old.name === item.name) ? [] : [{ kind, item, index }]));
      plan.pending = added.map(a => a.item.name);
      if (added.length && added.length <= 5) {
        const client = metadataClient(env, send);
        const names = await Promise.all(added.map(({ kind, item }) => kind === 'repositories'
          ? client.repository(item.name) : client.organization(item.name)));
        for (const [i, name] of names.entries()) {
          const { item, kind, index } = added[i];
          if (!name) return Response.json({ error: 'source', kind, index }, { status: 422 });
          item.name = name;
        }
        plan.pending = [];
      }
    }
    return await stub.fetch(endpoint, { method: 'PUT', body: JSON.stringify(plan) });
  } catch {
    return fail(503, 'unavailable');
  }
}
