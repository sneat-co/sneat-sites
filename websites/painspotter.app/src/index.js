import { readReport } from './report.js';
import { settings } from './settings.js';
export { GitHubHarvester } from './coordinator.js';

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
    const path = new URL(request.url).pathname;
    const scan = path === '/api/daily/scan';
    if (scan || path === '/api/daily/settings') {
      const allowed = scan ? ['GET', 'POST'] : ['GET', 'PUT'];
      if (!allowed.includes(request.method)) {
        const response = json(request, null, 405);
        response.headers.set('Allow', allowed.join(', '));
        return response;
      }
      const result = await settings(request, env);
      if (scan && result.status === 200) return result;
      if (scan && result.status === 204) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
      return json(request, await result.json(), result.status);
    }
    if (path !== '/api/daily') return env.ASSETS.fetch(request);
    if (!['GET', 'HEAD'].includes(request.method)) return json(request, null, 405);
    try {
      return json(request, await readReport(env, Date.now()), 200);
    } catch {
      return json(request, null, 503);
    }
  },
};
