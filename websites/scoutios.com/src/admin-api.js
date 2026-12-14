import { objectBody } from './json-body.js';

const origin = 'https://scoutios.com';
const modules = 'https://scoutios.internal/v1/modules';
const routes = new Map([
  ['/api/admin/modules', { url: modules, limit: 4096 }],
  ['/api/admin/sources', { url: 'https://painspotter.app/api/daily/settings', limit: 49152 }],
  ['/api/admin/report', { url: 'https://painspotter.app/api/daily', report: true }],
  ['/api/admin/github-watches', { url: 'https://api.sneat.cloud/v0/riposter/github-watches', limit: 4096 }],
  ['/api/admin/daily', { url: 'https://api.sneat.cloud/v0/riposter/daily' }],
]);

const headers = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

function error(status, code, extraHeaders) {
  return Response.json({ error: code }, { status, headers: { ...headers, ...extraHeaders } });
}

async function forward(url, send, authorization, body) {
  const forwarded = { Accept: 'application/json' };
  if (authorization) forwarded.Authorization = authorization;
  if (body !== undefined) forwarded['Content-Type'] = 'application/json';
  const response = await send(new Request(url, {
    method: body === undefined ? 'GET' : 'PUT', headers: forwarded, body,
    redirect: 'manual', signal: AbortSignal.timeout(20000),
  }));
  if (!response.status || (response.status >= 300 && response.status < 400)
    || !/^application\/json\b/i.test(response.headers.get('Content-Type') || '')) {
    await response.body?.cancel();
    return error(502, 'upstream_unavailable');
  }
  return new Response(response.body, { status: response.status, headers });
}

export async function adminApi(request, env, send = fetch) {
  const path = new URL(request.url).pathname;
  const route = routes.get(path);
  if (!route || request.url !== origin + path) return error(404, 'not_found');
  const allowed = route.limit ? ['GET', 'PUT'] : ['GET'];
  if (!allowed.includes(request.method)) return error(405, 'method_not_allowed', { Allow: allowed.join(', ') });
  const from = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if ((request.method === 'PUT' || from !== null) && from !== origin) return error(403, 'origin');
  if (site !== null && site !== 'same-origin') return error(403, 'origin');

  const authorization = request.headers.get('Authorization') || '';
  if (!route.report && (authorization.length > 8192 || !/^Bearer [^\s,]+$/i.test(authorization))) {
    return error(401, 'unauthorized');
  }
  let body;
  if (request.method === 'PUT') {
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) return error(415, 'json_required');
    body = await objectBody(request, route.limit, error);
    if (body instanceof Response) return body;
  }

  const binding = env.SCOUTIOS?.fetch.bind(env.SCOUTIOS);
  try {
    if (route.url === modules) {
      if (!binding) return error(503, 'collector_unavailable');
      return await forward(modules, binding, authorization, body);
    }
    return await forward(route.url, send, route.report ? undefined : authorization, body);
  } catch {
    return error(502, 'upstream_unavailable');
  }
}
