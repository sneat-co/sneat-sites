import test from 'node:test';
import assert from 'node:assert/strict';
import { excerpt, harvest, week } from '../src/harvest.js';
import { cluster, model } from '../src/cluster.js';
import { refresh, projectReport } from '../src/report.js';
import worker from '../src/index.js';

const now = Date.parse('2026-12-13T08:35:00Z');
const iso = ms => new Date(ms).toISOString();
const repo = 'cli/cli';
const text = 'Switching accounts fails when signing in.';
const user = { login: 'example', type: 'User' };
const issue = (number, name = repo) => ({
  html_url: 'https://github.com/' + name + '/issues/' + number,
  number, user, created_at: iso(now - number * 60000), body: text,
});
const comment = (number, id) => ({
  ...issue(number), html_url: issue(number).html_url + '#issuecomment-' + id,
  issue_url: 'https://api.github.com/repos/cli/cli/issues/' + number,
  id, created_at: iso(now - id), body: 'I had to switch accounts manually.',
});
const sample = (n, phrase = text) => ({
  source: { project: repo, number: String(n) }, time: now - n, text: phrase,
});
const vector = (x = 1, y = 0) => [x, y, ...Array(382).fill(0)];
const ai = { run: async (_, { text }) => ({ data: text.map(() => vector()) }) };
const sources = async url => Response.json(url.includes('/cli/cli/issues?') ? [issue(1), issue(2)] : []);
const snapshot = {
  generated: iso(now),
  groups: [{ label: 'Account switching', links: [{ ref: 'cli/cli/1', date: iso(now - 60000) }] }],
};

function storage(previous = null) {
  const calls = [];
  return {
    calls, stored: previous,
    async get(key, format) {
      calls.push(['get', key, format]);
      return this.stored;
    },
    async put(key, data, options) {
      calls.push(['put', key, options]);
      this.stored = JSON.parse(data);
    },
  };
}

test('rejects template text, code, identifiers, credentials, quotes and noisy comments', () => {
  for (const body of [
    'A clear and concise description of what the feature or problem is.',
    'See the error under Logs.', 'See the error below.', 'CANNOT GET THE SOFTWARE TO WORK',
    'This should not be slow on my machine.', 'Please see the error below.',
    'Unable to install gh --json', 'See https://example.com for this terminal error.',
    'My account cannot log in with password hunter', 'Unable to send token ghp_ABCD',
    'Error: the shell failed to start', 'The shell fails when using test@example.com',
    '    I cannot run a terminal.', '> The terminal is stuck.',
    '<!-- The terminal is stuck. -->', '```\nThe terminal is stuck.\n```',
    'A nice release with the latest settings.', null,
  ]) assert.equal(excerpt(body), '', body);
  assert.equal(excerpt('The terminal `token` is stuck.'), 'The terminal is stuck.');
  assert.equal(excerpt('See the error below.', text), text);
  assert.equal(excerpt(text, 'Report from @example'), text);
  assert.equal(excerpt(text, 'Terminal account setup'), 'Terminal account setup. ' + text);
});

test('public scan checks freshness, source and author, rejects PRs and picks a recent comment once', async () => {
  const calls = [];
  const results = await harvest([repo], now, async (url, opts) => {
    const path = new URL(url);
    calls.push(path.pathname);
    assert.equal(path.origin, 'https://api.github.com');
    assert.equal(path.searchParams.get('since'), iso(now - week));
    assert.equal(path.searchParams.get('sort'), 'created');
    assert.equal(opts.redirect, 'manual');
    assert.equal(opts.credentials, 'omit');
    assert.equal(new Headers(opts.headers).has('Authorization'), false);
    return Response.json(path.pathname.endsWith('/comments') ? [
      comment(1, 200), comment(1, 300),
      { ...comment(2, 1), created_at: iso(now - week), updated_at: iso(now) },
      { ...comment(3, 10), issue_url: comment(4, 10).issue_url },
      { ...comment(5, 10), html_url: comment(5, 10).html_url.replace('/issues/', '/pull/') },
      { ...comment(6, 10), id: 11 },
    ] : [
      issue(1), issue(15),
      { ...issue(2), pull_request: {} }, { ...issue(3), repository: { private: true } },
      { ...issue(4), user: { ...user, type: 'Bot' } }, { ...issue(5), user: { ...user, login: 'test[bot]' } },
      { ...issue(6), created_at: iso(now + 1) }, { ...issue(7), created_at: iso(now - week) },
      { ...issue(8), created_at: 'today' }, { ...issue(9), html_url: issue(9).html_url + '?raw' },
      issue(10, 'another/owner'), { ...issue(11), html_url: issue(12).html_url },
    ]);
  });
  assert.deepEqual(calls, ['/repos/cli/cli/issues', '/repos/cli/cli/issues/comments']);
  assert.deepEqual(results.map(item => item.source.url), [comment(1, 200).html_url, issue(15).html_url]);
});

test('caps the number of threads and shares the budget across repositories', async () => {
  const repos = [repo, 'microsoft/vscode', 'docker/compose'];
  const results = await harvest(repos, now, async url => {
    const name = new URL(url).pathname.split('/').slice(2, 4).join('/');
    return Response.json(url.includes('/comments') ? [] : Array.from({ length: 50 }, (_, i) => issue(i + 1, name)));
  });
  assert.equal(results.length, 60);
  for (const name of repos) assert.equal(results.filter(r => r.source.project === name).length, 20);
  await assert.rejects(harvest(['../'], now, () => assert.fail()));
  await assert.rejects(harvest([repo], now, async () => Response.json({})));
});

test('semantic similarity determines groups, weak links, singletons and ungrounded labels stay separate', async () => {
  const samples = [
    sample(1), sample(2, 'I cannot switch accounts.'), sample(3),
    sample(4, 'Local models cannot read large documents.'), sample(5, 'Missing the old behaviour.'),
  ];
  const groups = await cluster(samples, {
    async run(name, { text }) {
      assert.equal(name, model);
      assert.deepEqual(text, samples.slice(0, 4).map(s => s.text));
      // A and C are orthogonal. B is close to A. D is similar to A but lacks a common label.
      return { data: [vector(2), vector(4, 1), vector(0, 1), vector(2)] };
    },
  });
  assert.deepEqual(groups.map(g => [g.label, g.links.map(l => l.ref)]), [
    ['Account switching', ['cli/cli/1', 'cli/cli/2']], ['Local AI models', ['cli/cli/4']],
  ]);
  assert.equal(JSON.stringify(groups).includes(samples[1].text), false);
  assert.equal((await cluster([sample(1), sample(2)], {
    run: async () => ({ data: [vector(), vector(0, 1)] }),
  }))[0].links.length, 1);
});

test('topic labels distinguish authoring, authentication, and Docker-specific language', async () => {
  const cases = [
    [repo, 'The author cannot delete a branch.', 'Repository operations'],
    [repo, 'I cannot see the authenticated user.', 'Authentication'],
    [repo, 'OAuth authorization failed again.', 'Authentication'],
    [repo, 'The authoritative branch is missing.', 'Repository operations'],
    ['microsoft/vscode', 'I am unable to find the image in my document.', 'Document images'],
    ['microsoft/vscode', 'I cannot compose the message.', undefined],
    ['microsoft/vscode', 'Restarting the service is the only way to recover.', 'Service restarts'],
    ['microsoft/vscode', 'The remote git branch is missing.', 'Repository operations'],
    ['microsoft/vscode', 'I cannot pull the Docker image.', 'Containers and services'],
    ['docker/compose', 'The image cannot be pulled.', 'Containers and services'],
    ['docker/compose', 'I cannot restart a service.', 'Containers and services'],
    ['docker/compose', 'Compose fails to start.', 'Containers and services'],
  ];
  for (const [project, text, label] of cases) {
    const item = sample(1, text);
    item.source.project = project;
    assert.equal((await cluster([item], ai))[0]?.label, label, text);
  }
  const prior = { ...snapshot, groups: [{ label: 'Containers and services',
    links: [{ ref: 'microsoft/vscode/1', date: iso(now) }] }] };
  assert.deepEqual(projectReport(prior, now), prior);
});

test('uses complete linkage, bounded batches and reviewable group sizes', async () => {
  const chain = await cluster([sample(1), sample(2), sample(3)], {
    run: async () => ({ data: [vector(4, -3), vector(), vector(4, 3)] }),
  });
  assert.equal(chain[0].links.length, 2);
  const sizes = [];
  const groups = await cluster(Array.from({ length: 60 }, (_, i) => sample(i + 1)), {
    run: (...args) => { sizes.push(args[1].text.length); return ai.run(...args); },
  });
  assert.deepEqual(sizes, [20, 20, 20]);
  assert.equal(groups.length, 6);
  assert.ok(groups.every(g => g.links.length === 10));
  await assert.rejects(cluster(Array(61).fill(sample(1)), ai));
});

test('an incomplete scan or a malformed AI batch preserves the preceding snapshot', async () => {
  const REPORT = storage({ ...snapshot, generated: iso(now - 86400000), groups: [] });
  for (const request of [async () => Response.json({}, { status: 429 }), async () => Response.error(), async () => Response.redirect('https://example.test/other')]) {
    await assert.rejects(refresh({ REPORT, AI: ai }, now, request));
  }
  for (const data of [null, [], [vector()], [vector(0), vector()], [vector(NaN), vector()], [[], []]]) {
    await assert.rejects(refresh({ REPORT, AI: { run: async () => ({ data }) } }, now, sources));
  }
  assert.ok(REPORT.calls.every(([verb]) => verb === 'get'));
});

test('scheduler and bootstrap share one bounded refresh, with a same-day guard', async () => {
  const REPORT = storage();
  const env = { REPORT, AI: ai };
  assert.deepEqual(await refresh(env, now, sources, true), { updated: true, groups: 1, issues: 2 });
  assert.deepEqual(REPORT.calls, [
    ['get', 'daily:github:v1', 'json'], ['put', 'daily:github:v1', { expirationTtl: 604800 }],
  ]);
  assert.deepEqual(Object.keys(REPORT.stored).sort(), ['generated', 'groups']);
  for (const forbidden of [text, user.login, 'body', 'vector', 'data', 'user']) {
    assert.equal(JSON.stringify(REPORT.stored).includes(forbidden), false);
  }
  let noRetry = false;
  await worker.scheduled({ scheduledTime: now, noRetry() { noRetry = true; } }, env);
  assert.ok(noRetry);
  assert.deepEqual(await refresh(env, now + 86400000, () => assert.fail(), true), { updated: false });
  assert.equal(REPORT.calls.filter(([verb]) => verb === 'put').length, 1);
});

test('snapshot read omits expired links and unrelated fields, rejects forged labels and refs', () => {
  assert.deepEqual(projectReport({ ...snapshot, text, author: user }, now), snapshot);
  assert.deepEqual(projectReport(snapshot, now + week), { ...snapshot, groups: [] });
  for (const ref of ['cli/cli/1,cli/cli/2', 'other/other/1', 'javascript:open', 'cli/cli/1#', 1]) {
    assert.throws(() => projectReport({ ...snapshot, groups: [
      { label: 'Account switching', links: [{ ref, date: iso(now) }] },
    ] }, now));
  }
  assert.throws(() => projectReport({ ...snapshot, groups: [...snapshot.groups, ...snapshot.groups] }, now));
  assert.throws(() => projectReport({ ...snapshot, groups: [{ ...snapshot.groups[0], label: text }] }, now));
});

test('public endpoint reads once, rejects triggers and delegates all other paths to static assets', async () => {
  const REPORT = storage({ ...snapshot, generated: iso(Date.now()), groups: [] });
  const env = { REPORT, ASSETS: { fetch: () => new Response('asset', { status: 404 }) } };
  const get = (path, method = 'GET') => worker.fetch(new Request('https://painspotter.app' + path, { method }), env);
  assert.equal((await get('/missing')).status, 404);
  assert.equal((await get('/api/daily', 'POST')).status, 405);
  assert.equal((await get('/api/refresh')).status, 404);
  assert.equal(REPORT.calls.length, 0);
  assert.deepEqual(await (await get('/api/daily?run=1')).json(), REPORT.stored);
  assert.equal(REPORT.calls.length, 1);
  assert.equal(await (await get('/api/daily', 'HEAD')).text(), '');
  REPORT.stored = null;
  assert.equal(await (await get('/api/daily')).json(), null);
  REPORT.stored = { text };
  const broken = await get('/api/daily');
  assert.equal(broken.status, 503);
  assert.equal(await broken.json(), null);
});

test('operator adapter handles an absent key and never sends its Cloudflare token to GitHub', async () => {
  const { bindings } = await import('./cloudflare.mjs');
  const credentials = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 'only-cloudflare' };
  const methods = [];
  const env = bindings(credentials, async (url, opts) => {
    assert.equal(new URL(url).origin, 'https://api.cloudflare.com');
    assert.equal(opts.headers.Authorization, 'Bearer only-cloudflare');
    assert.equal(opts.redirect, 'error');
    methods.push(opts.method);
    if (opts.method === 'POST') {
      assert.ok(url.endsWith('/ai/run/' + model));
      return Response.json({ success: true, result: await ai.run(model, JSON.parse(opts.body)) });
    }
    assert.ok(url.includes('/values/daily%3Agithub%3Av1'));
    if (opts.method === 'GET') return Response.json({ errors: [{ code: 10009, message: 'key not found' }] }, { status: 404 });
    assert.ok(url.endsWith('?expiration_ttl=604800'));
    assert.equal(JSON.parse(opts.body).groups[0].links.length, 2);
    return Response.json({ success: true });
  });
  const result = await refresh(env, now, (url, opts) => {
    assert.equal(new Headers(opts.headers).has('Authorization'), false);
    return sources(url);
  }, true);
  assert.deepEqual(result, { updated: true, groups: 1, issues: 2 });
  assert.deepEqual(methods, ['GET', 'POST', 'PUT']);
  const denied = bindings(credentials, async () => Response.json({ errors: [{ code: 10009, message: 'namespace not found' }] }, { status: 404 }));
  await assert.rejects(refresh(denied, now, () => assert.fail(), true), /Read failed/);
});
