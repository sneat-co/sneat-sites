import { readFileSync } from 'node:fs';

export function bindings(credentials, request = fetch) {
  const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const namespace = config.match(/"binding":\s*"REPORT",\s*"id":\s*"([0-9a-f]{32})"/)?.[1];
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = credentials;
  if (!namespace || !/^[0-9a-f]{32}$/.test(account) || !token) throw Error('Missing Cloudflare configuration');

  async function cloudflare(path, method, body) {
    return request('https://api.cloudflare.com/client/v4/accounts/' + account + path, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': method === 'POST' ? 'application/json' : 'text/plain',
      },
    });
  }

  const value = key => '/storage/kv/namespaces/' + namespace + '/values/' + encodeURIComponent(key);
  return {
    AI: {
      async run(model, payload) {
        const response = await cloudflare('/ai/run/' + model, 'POST', JSON.stringify(payload));
        const data = await response.json();
        if (!response.ok || !data.success) throw Error('AI unavailable');
        return data.result;
      },
    },
    REPORT: {
      async get(key) {
        const response = await cloudflare(value(key), 'GET');
        const data = await response.json();
        if (response.status === 404 && data.errors?.some(error => error.code === 10009 && /key not found/i.test(error.message))) return null;
        if (!response.ok) throw Error('Read failed');
        return data;
      },
      async put(key, body, { expirationTtl }) {
        const response = await cloudflare(value(key) + '?expiration_ttl=' + expirationTtl, 'PUT', body);
        if (!response.ok || !(await response.json()).success) throw Error('Write failed');
      },
    },
  };
}
