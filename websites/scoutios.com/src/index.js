const path = '/api/collect';
const endpoint = 'https://scoutios.com' + path;
const limit = 4096;
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

function failure(status, error, extraHeaders) {
  return Response.json({ ok: false, error }, { status, headers: { ...headers, ...extraHeaders } });
}

async function objectBody(request) {
  if (Number(request.headers.get('Content-Length')) > limit) return failure(413, 'body_too_large');
  if (!request.body) return failure(400, 'invalid_request');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => {});
        return failure(413, 'body_too_large');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)) return text;
  } catch {
    await reader.cancel().catch(() => {});
  } finally {
    reader.releaseLock();
  }
  return failure(400, 'invalid_request');
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== path) return env.ASSETS.fetch(request);
    if (request.url !== endpoint) return failure(404, 'not_found');
    if (request.method !== 'POST') return failure(405, 'method_not_allowed', { Allow: 'POST' });
    const authorization = request.headers.get('Authorization') ?? '';
    if (authorization.length > 16384 + 7 || !/^Bearer [^\s,]+$/.test(authorization)) {
      return failure(401, 'unauthorized');
    }
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return failure(415, 'json_required');
    }
    if (!env.SCOUTIOS) return failure(503, 'collector_unavailable');
    const body = await objectBody(request);
    if (body instanceof Response) return body;

    try {
      const upstream = await env.SCOUTIOS.fetch(new Request('https://scoutios.internal/v1/host', {
        method: 'POST',
        headers: { Authorization: authorization, 'Content-Type': 'application/json' },
        redirect: 'manual',
        body,
      }));
      if (!upstream.status || (upstream.status >= 300 && upstream.status < 400)) {
        await upstream.body?.cancel();
        return failure(502, 'collector_unavailable');
      }
      const retryAfter = upstream.headers.get('Retry-After');
      const output = new Response(upstream.body, { status: upstream.status, headers });
      if (upstream.status === 503 && /^\d+$/.test(retryAfter)) output.headers.set('Retry-After', retryAfter);
      return output;
    } catch {
      return failure(502, 'collector_unavailable');
    }
  },
};
