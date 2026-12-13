import { limit, repository, validTime } from '../public/daily/settings/plan.js';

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

export function validate(data) {
  if (!data || !Number.isSafeInteger(data.revision) || data.revision < 0
      || typeof data.enabled !== 'boolean') return null;
  const { revision, enabled, days, time } = data;
  // Pausing needs neither draft fields nor a working GitHub connection.
  if (!enabled && Object.keys(data).length === 2) return { enabled, revision };
  if (Object.keys(data).length !== 5 || !Array.isArray(data.repositories)
      || data.repositories.length > limit || !Array.isArray(days) || days.length > 7
      || days.some(d => !Number.isInteger(d) || d < 0 || d > 6) || new Set(days).size !== days.length
      || (time !== '' && !validTime(time))) return null;
  const repositories = data.repositories.map(repository);
  if (repositories.some(name => !name) || new Set(repositories.map(r => r.toLowerCase())).size !== repositories.length) return null;
  if (enabled && (!repositories.length || !days.length || !time)) return null;
  return { enabled, revision, repositories, days, time };
}

async function verifyRepository(name, send) {
  const result = await send('https://api.github.com/repos/' + name, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PainSpotter-Public-Research' },
    redirect: 'manual', credentials: 'omit', signal: AbortSignal.timeout(10000),
  });
  if (result.status === 429 || result.status === 403 || result.status >= 500) throw Error('Unavailable');
  if (!result.ok) return null;
  const data = await result.json();
  const canonical = repository(data?.full_name);
  if (data?.private !== false || data.visibility !== 'public' || data.has_issues !== true
      || canonical.toLowerCase() !== name.toLowerCase() || canonical !== data.full_name) return null;
  return canonical;
}

async function readPlan(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '') || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let input = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 4096) {
      await reader.cancel();
      return null;
    }
    input += decoder.decode(value, { stream: true });
  }
  try {
    return validate(JSON.parse(input + decoder.decode()));
  } catch {
    return null;
  }
}

export async function settings(request, env, send = fetch) {
  const fail = (status, error, index) => Response.json({ error, index }, { status });
  try {
    const status = await operator(request, send);
    if (status !== 200) return fail(status, 'access');
    let body;
    if (request.method === 'PUT') {
      const plan = await readPlan(request);
      if (!plan) return fail(400, 'settings');
      if (plan.repositories) {
        const names = await Promise.all(plan.repositories.map(repo => verifyRepository(repo, send)));
        const invalid = names.indexOf(null);
        if (invalid >= 0) return fail(422, 'repository', invalid);
        plan.repositories = names;
      }
      body = JSON.stringify(plan);
    }
    // Never pass browser headers or tokens into the coordinator.
    return await env.HARVESTER.getByName('public-github').fetch('https://internal/settings', {
      method: request.method, body,
    });
  } catch {
    return fail(503, 'unavailable');
  }
}
