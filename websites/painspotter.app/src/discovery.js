import { organization, repository } from '../public/daily/settings/plan.js';

const api = 'https://api.github.com';
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'PainSpotter-Public-Research' };
const options = () => ({ redirect: 'manual', credentials: 'omit', signal: AbortSignal.timeout(10000) });

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function tokenFor(env, send) {
  const { GITHUB_APP_ID: issuer, GITHUB_INSTALLATION_ID: id, GITHUB_PRIVATE_KEY: pem } = env;
  if (!issuer && !id && !pem) return null;
  if (!issuer || !/^[a-zA-Z0-9._-]{1,100}$/.test(issuer) || !/^[1-9]\d{0,18}$/.test(id) || !pem) {
    throw Error('Incomplete GitHub App settings');
  }
  const bytes = new TextEncoder();
  const part = value => encode(bytes.encode(JSON.stringify(value)));
  const now = Math.floor(Date.now() / 1000);
  const claims = { iat: now - 60, exp: now + 540, iss: issuer };
  const unsigned = part({ typ: 'JWT', alg: 'RS256' }) + '.' + part(claims);
  const raw = pem.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').replace(/\s/g, '');
  const algo = 'RSASSA-PKCS1-v1_5';
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(raw), c => c.charCodeAt(0)),
    { name: algo, hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign(algo, key, bytes.encode(unsigned));
  const result = await send(api + '/app/installations/' + id + '/access_tokens', {
    ...options(), method: 'POST',
    headers: { ...headers, Authorization: 'Bearer ' + unsigned + '.' + encode(new Uint8Array(signature)), 'Content-Type': 'application/json' },
    body: JSON.stringify({ permissions: { metadata: 'read' } }),
  });
  if (!result.ok) throw Error('GitHub App unavailable');
  const data = await result.json();
  if (typeof data?.token !== 'string' || !data.token || data.permissions?.metadata !== 'read'
      || Object.keys(data.permissions).length !== 1 || !(Date.parse(data.expires_at) > Date.now())) {
    throw Error('Invalid GitHub App token');
  }
  return data.token;
}

function publicName(row) {
  const name = repository(row?.full_name);
  return row?.private === false && row.visibility === 'public' && row.has_issues === true
    && !row.disabled && name && name === row.full_name ? name : '';
}

// One temporary token per operation, only for the fixed metadata endpoints.
// Issue and comment fetches never pass through this client.
export function metadataClient(env, send = fetch) {
  let pending;
  async function get(path) {
    const token = await (pending ??= tokenFor(env, send));
    const result = await send(api + path, {
      ...options(), headers: token ? { ...headers, Authorization: 'Bearer ' + token } : { ...headers },
    });
    if (result.status === 401 || result.status === 403 || result.status === 429 || result.status >= 500) {
      throw Error('GitHub metadata unavailable');
    }
    return result.ok ? result.json() : null;
  }
  return {
    async repository(name) {
      if (!name || repository(name) !== name) return null;
      const canonical = publicName(await get('/repos/' + name));
      return canonical.toLowerCase() === name.toLowerCase() ? canonical : null;
    },
    async organization(name) {
      if (!name || organization(name) !== name) return null;
      const row = await get('/orgs/' + name);
      const canonical = organization(row?.login);
      return canonical === row?.login && canonical.toLowerCase() === name.toLowerCase() ? canonical : null;
    },
    async discover(name, page) {
      if (!name || organization(name) !== name || !Number.isSafeInteger(page) || page <= 0) throw Error('Invalid discovery');
      const rows = await get('/orgs/' + name + '/repos?type=public&sort=created&direction=asc&per_page=100&page=' + page);
      if (!Array.isArray(rows) || rows.length > 100) throw Error('Invalid GitHub page');
      const repos = new Map();
      for (const row of rows) {
        const full = publicName(row);
        if (!full || full.split('/')[0].toLowerCase() !== name.toLowerCase()) continue;
        repos.set(full.toLowerCase(), full);
      }
      return { names: [...repos.values()], more: rows.length === 100 };
    },
  };
}
