import { readReport, refresh } from './report.js';

function json(request, data, status) {
  const headers = {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
  };
  if (status === 405) headers.Allow = 'GET, HEAD';
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(data), { headers, status });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/daily') return env.ASSETS.fetch(request);
    if (!['GET', 'HEAD'].includes(request.method)) return json(request, null, 405);
    try {
      return json(request, await readReport(env, Date.now()), 200);
    } catch {
      return json(request, null, 503);
    }
  },

  async scheduled(controller, env) {
    controller.noRetry();
    try {
      await refresh(env, controller.scheduledTime);
    } catch {
      // Provider exceptions may contain an excerpt or a response body.
      throw Error('Daily GitHub refresh failed. Previous report left unchanged.');
    }
  },
};
