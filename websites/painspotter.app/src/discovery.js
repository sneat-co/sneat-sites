import { organization, repository } from '../public/daily/settings/plan.js';
import { Registry, Run } from '../public/scoutios/scoutios.js';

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
// Issue and comment fetches never pass through this provider.
function githubMetadata(env, send) {
  let pending;
  async function get(path, signal) {
    const token = await (pending ??= tokenFor(env, send));
    const request = options();
    const result = await send(api + path, {
      ...request, signal: AbortSignal.any([signal, request.signal]),
      headers: token ? { ...headers, Authorization: 'Bearer ' + token } : { ...headers },
    });
    if (result.status === 401 || result.status === 403 || result.status === 429 || result.status >= 500) {
      throw Error('GitHub metadata unavailable');
    }
    return result.ok ? result.json() : null;
  }
  const item = name => ({ id: 'https://github.com/' + name.toLowerCase(), payload: name });
  return {
    sharePublic: false,
    async collect({ kind, name, page }, signal) {
      if (kind === 'repository') {
        if (!name || repository(name) !== name) return { items: [] };
        const canonical = publicName(await get('/repos/' + name, signal));
        return { items: canonical.toLowerCase() === name.toLowerCase() ? [item(canonical)] : [] };
      }
      if (kind === 'organization') {
        if (!name || organization(name) !== name) return { items: [] };
        const row = await get('/orgs/' + name, signal);
        const canonical = organization(row?.login);
        return { items: canonical === row?.login && canonical.toLowerCase() === name.toLowerCase() ? [item(canonical)] : [] };
      }
      if (kind !== 'discover' || !name || organization(name) !== name
          || !Number.isSafeInteger(page) || page <= 0) throw Error('Invalid discovery');
      const rows = await get('/orgs/' + name + '/repos?type=public&sort=created&direction=asc&per_page=100&page=' + page, signal);
      if (!Array.isArray(rows) || rows.length > 100) throw Error('Invalid GitHub page');
      const repos = new Map();
      for (const row of rows) {
        const full = publicName(row);
        if (!full || full.split('/')[0].toLowerCase() !== name.toLowerCase()) continue;
        repos.set(full.toLowerCase(), full);
      }
      return { items: [...repos.values()].map(item), metadata: { more: rows.length === 100 } };
    },
  };
}

export function metadataClient(env, send = fetch) {
  const registry = new Registry();
  registry.register('github', githubMetadata(env, send));
  async function collect(query) {
    const run = new Run(registry);
    try {
      return await run.collect({ source: 'github', access: 'restricted', query });
    } finally {
      run.close();
    }
  }
  async function lookup(kind, name) {
    if (typeof name !== 'string') return null;
    const { items: [item] } = await collect({ kind, name });
    return item?.payload ?? null;
  }
  return {
    repository: name => lookup('repository', name),
    organization: name => lookup('organization', name),
    async discover(name, page) {
      const { items, metadata } = await collect({ kind: 'discover', name, page });
      return { names: items.map(item => item.payload), more: metadata.more };
    },
  };
}
