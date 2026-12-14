import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { GitHubHarvester } from '../src/index.js';
import { settings, validate } from '../src/settings.js';
import { nextRun, repository, defaults, planChanged } from '../public/daily/settings/plan.js';
import { parseSources } from '../public/github/references.js';
import { githubIssueIdentity } from '../public/scoutios/github.js';

const endpoint = 'https://painspotter.app/api/daily/settings';
const plan = {
  revision: 0, repositories: [defaults('Example/Public')], organizations: [], budget: 60, days: [1, 2, 3, 4, 5], time: '09:10', enabled: true,
};
const session = { ok: true, mode: 'firestore', user: { uid: 'operator' }, roles: { isOperator: true } };
const metadata = { full_name: 'Example/Public', has_issues: true, visibility: 'public', private: false };

function request(body) {
  return new Request(endpoint, {
    method: body ? 'PUT' : 'GET',
    headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
}

function coordinator(providers) {
  const ops = [];
  let record;
  let candidates;
  let alarm;
  let published;
  const storage = {
    async get(key) {
      if (key === 'candidates') return structuredClone(candidates);
      assert.equal(key, 'settings');
      ops.push('read');
      return structuredClone(record);
    },
    async put(key, data) {
      if (key === 'candidates') { candidates = structuredClone(data); return; }
      assert.equal(key, 'settings');
      ops.push('write');
      record = structuredClone(data);
    },
    async delete(key) { assert.equal(key, 'candidates'); candidates = undefined; },
    async setAlarm(at) { alarm = at; },
    async deleteAlarm() { alarm = null; },
  };
  const ctx = { storage, blockConcurrencyWhile: task => task(), waitUntil(task) { this.task = task; } };
  const calls = [];
  const availability = [];
  const collector = {
    availability: () => Response.json({ ok: true, active: true }),
    sample: () => assert.fail('Unexpected sample'),
    embed: items => Response.json({ data: items.map(() => Array(384).fill(1)) }),
  };
  const env = {
    REPORT: { async put(key, value, options) {
      assert.equal(key, 'daily:github:v1');
      assert.equal(options.expirationTtl, 604800);
      published = JSON.parse(value);
    } },
    SCOUTIOS: { async fetch(request) {
      assert.equal(request.url, 'https://scoutios.internal/v1/collect');
      assert.equal(request.method, 'POST');
      assert.equal(request.redirect, 'manual');
      assert.equal(request.signal.aborted, false);
      assert.deepEqual([...request.headers], [['content-type', 'application/json']]);
      const input = await request.json();
      if (input.op === 'availability') { availability.push(input); return collector.availability(); }
      calls.push(input);
      if (input.op === 'embed') return collector.embed(input.items);
      assert.ok(['github-issues', 'github-comments'].includes(input.op));
      return collector.sample(input);
    } },
  };
  const object = new GitHubHarvester(ctx, env, providers);
  return {
    ops, object, collector, calls, availability, snapshot: () => ({ record, alarm, published, candidates }),
    binding: { HARVESTER: { getByName(name) {
      assert.equal(name, 'public-github');
      return { fetch(url, opts = {}) {
        assert.equal(new Headers(opts.headers).has('Authorization'), false);
        return object.fetch(new Request(url, opts));
      } };
    } } },
  };
}

test('repository normalization accepts owner/repo or a public GitHub URL and rejects paths and fragments', () => {
  for (const name of ['Example/Public', ' https://GitHub.com/Example/Public/ ', 'Example/Public/']) {
    assert.equal(repository(name), 'Example/Public');
  }
  for (const value of ['foo', 'github.com/org/repo', 'a/b/x', '../x', 'org/..', 'org/.',
    'org/repo#123', 'org/repo?x', 'a/b/1,c/d', 'http://github.com/x/y', 'https://github.com@other.invalid/x/y',
    'https://foo.github.com/a/b', 'a/b%2F', null, [], 1]) assert.equal(repository(value), '');
});

test('accepts empty paused settings, rejects invalid and unbounded plans', () => {
  assert.deepEqual(validate(plan), plan);
  assert.deepEqual(validate({ revision: 5, enabled: false }), { revision: 5, enabled: false });
  assert.ok(validate({ ...plan, enabled: false, repositories: [], days: [], time: '' }));
  for (const invalid of [
    { time: '09' }, { time: '24:00' }, { time: '13:60' }, { time: '09:30:01' }, { time: '' }, { time: 910 },
    { days: [1, 1] }, { days: [7] }, { days: [-1] }, { days: ['1'] }, { days: [] },
    { repositories: [] }, { repositories: [defaults('a/b'), defaults('A/B')] },
    { repositories: Array.from({ length: 101 }, (_, i) => defaults('org/repo-' + i)) },
    { organizations: Array.from({ length: 11 }, (_, i) => defaults('org-' + i)) },
    { organizations: [defaults('a/b')] }, { organizations: [{ ...defaults('org'), paused: 'true' }] },
    { organizations: [{ ...defaults('org'), priority: 'invalid' }] },
    { organizations: [{ ...defaults('org'), days: [1] }] },
    { organizations: [{ ...defaults('org'), time: '10:00' }] },
    { budget: null }, { budget: 0 }, { budget: 301 }, { budget: 12.5 },
    { repositories: [defaults('a/..')] }, { enabled: 1 }, { enabled: 'false' }, { revision: undefined },
    { revision: -1 }, { revision: 1.1 }, { nextRun: 'tomorrow' }, { credentials: 'x' },
  ]) assert.equal(validate({ ...plan, ...invalid }), null);
});

test('UTC wake-ups cross weekends and year boundaries, never repeat a UTC date', () => {
  const next = (changes, date) => nextRun({ ...plan, ...changes }, Date.parse(date));
  assert.equal(next({}, '2026-12-11T09:09Z'), '2026-12-11T09:10:00.000Z');
  assert.equal(next({}, '2026-12-11T09:10Z'), '2026-12-14T09:10:00.000Z');
  assert.equal(next({ days: [0], time: '00:00' }, '2026-12-31T23:59Z'), '2027-01-03T00:00:00.000Z');
  assert.equal(next({ days: [4], lastRun: '2026-12-31T08:00:00.000Z' }, '2026-12-31T08:01Z'), '2027-01-07T09:10:00.000Z');
  assert.equal(next({ days: [] }, '2026-12-31T23:59Z'), null);
});

test('every settings read and write needs a fresh affirmative operator session', async () => {
  const { binding, ops } = coordinator();
  for (const method of ['GET', 'PUT', 'DELETE', 'HEAD', 'POST']) {
    const response = await worker.fetch(new Request(endpoint, { method }), binding);
    assert.equal(response.status, ['GET', 'PUT'].includes(method) ? 401 : 405);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
  for (const req of [request(), request(plan)]) {
    for (const invalid of [
      {}, { ...session, ok: false }, { ...session, mode: 'local' }, { ...session, user: { uid: '' } },
      { ...session, roles: { isOperator: false } }, { ...session, roles: { isOperator: 'true' } },
    ]) assert.equal((await settings(req, binding, async () => Response.json(invalid))).status, 403);
    assert.equal((await settings(req, binding, async () => Response.error())).status, 503);
    assert.equal((await settings(req, binding, async () => Response.redirect('https://example.test/'))).status, 503);
  }
  assert.deepEqual(ops, []);
});

function send(repo = metadata) {
  return async (url, opts) => {
    assert.equal(opts.redirect, 'manual');
    if (url === 'https://api.sneat.cloud/v0/riposter/session') {
      assert.equal(opts.headers.Authorization, 'Bearer fixture');
      return Response.json(session);
    }
    assert.equal(url.toLowerCase(), 'https://api.github.com/repos/example/public');
    assert.equal(opts.credentials, 'omit');
    assert.equal(new Headers(opts.headers).has('Authorization'), false);
    return repo instanceof Response ? repo : Response.json(repo);
  };
}

test('operator saves only verified public repositories and cannot set arbitrary stored fields', async () => {
  const { binding, ops } = coordinator();
  for (const invalid of [
    { ...metadata, private: true }, { ...metadata, visibility: 'internal' }, { ...metadata, has_issues: false },
    { ...metadata, full_name: 'other/other' }, Response.redirect('https://example.test/'),
    new Response(null, { status: 404 }),
  ]) assert.equal((await settings(request(plan), binding, send(invalid))).status, 422);
  assert.equal((await settings(request(plan), binding, send(new Response(null, { status: 429 })))).status, 503);
  assert.equal((await settings(request({ ...plan, repositories: ['x'.repeat(5000)] }), binding, send())).status, 400);
  assert.equal((await settings(request({ ...plan, status: 'succeeded' }), binding, send())).status, 400);
  assert.ok(ops.every(op => op === 'read'));
});

test('view stays empty without seeding, saves canonical names, rejects stale edits and cancels alarms on pause', async () => {
  const { binding, snapshot, ops, object } = coordinator();
  const api = body => settings(request(body), binding, send());
  const blank = await (await api()).json();
  assert.deepEqual(blank, {
    revision: 0, ...blankPlan(), nextRun: null, lastRun: null, status: 'never',
    used: 0, batches: 0, app: false, progress: [],
  });
  assert.deepEqual(ops, ['read']);
  assert.equal(snapshot().record, undefined);
  const saved = await (await api({ ...plan, repositories: [defaults('https://github.com/example/public/')] })).json();
  assert.deepEqual(saved.repositories, plan.repositories);
  assert.deepEqual(ops, ['read', 'read', 'read', 'write']);
  assert.equal(saved.revision, 1);
  assert.equal(Date.parse(saved.nextRun), snapshot().alarm);
  assert.equal((await api(plan)).status, 409);
  assert.deepEqual(saved, await (await api()).json());
  let calls = 0;
  const paused = await settings(request({ enabled: false, revision: 1 }), binding, async () => {
    calls++;
    return Response.json(session);
  });
  assert.equal(calls, 1);
  assert.equal(paused.status, 200);
  assert.equal(snapshot().alarm, null);
  assert.deepEqual(snapshot().record.repositories, plan.repositories);
  await object.alarm();
  assert.equal(snapshot().published, undefined);
  assert.equal(snapshot().alarm, null);
  await api({ ...blankPlan(), revision: 2 });
  assert.deepEqual(snapshot().record.repositories, []);
});

function blankPlan() {
  return { enabled: false, repositories: [], organizations: [], days: [], time: '', budget: null };
}

test('wake-up claims one UTC date, publishes only once and rearms before scanning', async t => {
  const { object, snapshot, ops, calls, collector } = coordinator();
  const date = Date.parse('2026-12-14T09:00:00Z');
  t.mock.method(Date, 'now', () => date);
  await object.fetch(request(plan));
  const when = snapshot().alarm;
  await object.alarm();
  assert.equal(snapshot().alarm, when);
  Date.now.mock.mockImplementation(() => when);
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected outbound request'));
  collector.sample = ({ op }) => {
    assert.ok(snapshot().alarm > when);
    assert.equal(snapshot().record.status, 'running');
    return Response.json(op === 'github-comments' ? [] : [{
      user: { type: 'User', login: 'sample' }, number: 123,
      html_url: 'https://github.com/Example/Public/issues/123',
      created_at: new Date(date).toISOString(), title: 'Search results fail to load in the editor.',
    }]);
  };
  ops.length = 0;
  await object.alarm();
  assert.deepEqual(ops, ['read', 'read', 'write', 'read', 'write']);
  assert.equal(snapshot().record.status, 'success');
  assert.equal(snapshot().published.groups[0].links[0].ref, 'Example/Public/123');
  assert.equal(snapshot().record.nextRun, '2026-12-15T09:10:00.000Z');
  await object.alarm();
  const since = new Date(when - 7 * 86400000).toISOString();
  assert.deepEqual(calls, [
    { op: 'github-issues', repo: 'Example/Public', since },
    { op: 'github-comments', repo: 'Example/Public', since },
    { op: 'embed', items: [{ ref: 'Example/Public/123', text: 'Search results fail to load in the editor.' }] },
  ]);
});

test('pause during an in-flight scan prevents stale publication, failed scans leave KV alone', async t => {
  const { object, snapshot, collector } = coordinator();
  const date = Date.parse('2026-12-14T09:00:00Z');
  t.mock.method(Date, 'now', () => date);
  await object.fetch(request(plan));
  Date.now.mock.mockImplementation(() => date + 600000);
  const sample = t.mock.method(collector, 'sample', () => Response.error());
  await object.alarm();
  assert.equal(snapshot().record.status, 'failed');
  assert.equal(snapshot().published, undefined);
  assert.ok(snapshot().alarm > Date.now());
  Date.now.mock.mockImplementation(() => date + 86400000 + 600000);
  sample.mock.mockImplementationOnce(async () => {
    await object.fetch(request({ enabled: false, revision: 1 }));
    return Response.json([]);
  });
  sample.mock.mockImplementation(() => Response.json([]));
  await object.alarm();
  assert.equal(snapshot().alarm, null);
  assert.equal(snapshot().record.status, 'cancelled');
  assert.equal(snapshot().published, undefined);
});

function startClock(t, instant = '2026-12-14T09:00:00Z') {
  const start = Date.parse(instant);
  t.mock.method(Date, 'now', () => start);
  return async c => {
    const at = c.snapshot().alarm;
    assert.ok(at >= Date.now());
    Date.now.mock.mockImplementation(() => at);
    await c.object.alarm();
  };
}

function fixture(name, number = 1) {
  return { user: { type: 'User', login: 'example' }, number,
    html_url: 'https://github.com/' + name + '/issues/' + number,
    created_at: new Date(Date.now() - 60000).toISOString(), title: 'Search results fail to load in the editor.' };
}

function busy(seconds = 1) {
  return Response.json({ error: 'provider_busy' }, { status: 503, headers: { 'Retry-After': String(seconds) } });
}

test('a busy collector keeps a scheduled repository due at the existing pacing interval', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request(plan));
  c.collector.sample = () => busy();
  await wake(c);
  assert.equal(c.snapshot().record.status, 'failed');
  assert.equal(c.snapshot().record.batches, 1);
  assert.equal(c.snapshot().record.used, 0);
  assert.equal(c.snapshot().alarm, Date.now() + 15 * 60000);
  assert.equal(c.snapshot().published, undefined);
  c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
  await wake(c);
  assert.equal(c.snapshot().record.status, 'success');
  assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Example/Public/1');
  assert.equal(c.snapshot().record.nextRun, '2026-12-15T09:10:00.000Z');
});

test('an organization resumes at the first deferred member and respects a longer Retry-After', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request({ ...plan, repositories: [], organizations: [defaults('Team')] }));
  const repos = ['Team/First', 'Team/Deferred', 'Team/Last'];
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/orgs/Team/repos');
    return Response.json(repos.map(full_name => ({ ...metadata, full_name })));
  });
  c.collector.sample = ({ op, repo }) => {
    if (op === 'github-issues') return Response.json([fixture(repo)]);
    return repo === repos[1] ? busy(2400) : Response.json([]);
  };
  await wake(c);
  assert.equal(c.snapshot().record.status, 'partial');
  assert.equal(c.snapshot().record.used, 2);
  assert.equal(c.snapshot().record.work[0].offset, 1);
  assert.equal(c.snapshot().alarm, Date.now() + 40 * 60000);
  const refs = () => c.snapshot().published.groups.flatMap(({ links }) => links.map(({ ref }) => ref)).sort();
  assert.deepEqual(refs(), ['Team/First/1', 'Team/Last/1']);
  const calls = c.calls.length;
  await c.object.alarm();
  assert.equal(c.calls.length, calls);
  assert.equal(c.snapshot().alarm, Date.now() + 40 * 60000);
  c.collector.sample = ({ op, repo }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
  await wake(c);
  assert.deepEqual(c.calls.slice(calls).filter(({ op }) => op === 'github-issues').map(({ repo }) => repo), repos.slice(1));
  assert.deepEqual(refs(), repos.map(repo => repo + '/1').sort());
  assert.equal(c.snapshot().record.work[0].offset, 0);
  assert.equal(c.snapshot().record.used, 3);
});

test('an admission-deferred embedding batch retains completed vectors and retries scheduled sources', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request(plan));
  c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues'
    ? Array.from({ length: 25 }, (_, i) => fixture(repo, i + 1)) : []);
  const embed = c.collector.embed;
  c.collector.embed = items => items.length === 20 ? embed(items) : busy();
  await wake(c);
  assert.equal(c.snapshot().record.status, 'partial');
  assert.equal(c.snapshot().record.used, 20);
  assert.equal(c.snapshot().candidates.length, 20);
  assert.equal(c.snapshot().alarm, Date.now() + 15 * 60000);
  c.collector.embed = embed;
  await wake(c);
  assert.equal(c.snapshot().record.status, 'success');
  assert.equal(c.snapshot().record.used, 25);
  assert.equal(c.snapshot().candidates.length, 25);
  assert.deepEqual(c.calls.filter(({ op }) => op === 'embed').map(({ items }) => items.length), [20, 5, 5]);
});

test('100 repositories spread across alarms, 4 failed metadata checks consume all slots', async t => {
  const c = coordinator();
  const wake = startClock(t);
  const repos = Array.from({ length: 100 }, (_, i) => defaults('org/repo-' + i));
  const result = await settings(request({ ...plan, repositories: repos }), c.binding, async url => {
    assert.equal(url, 'https://api.sneat.cloud/v0/riposter/session');
    return Response.json(session);
  });
  assert.equal(result.status, 200);
  let count = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'https://api.github.com/repos/org/repo-' + count++);
    return new Response(null, { status: 404 });
  });
  for (let i = 0; i < 25; i++) {
    await wake(c);
    assert.equal(count, 4 * (i + 1));
    assert.equal(c.snapshot().record.status, 'failed');
  }
  assert.equal(c.snapshot().record.nextRun, '2026-12-15T09:10:00.000Z');
  assert.equal(c.snapshot().record.used, 0);
});

test('overrides exclude paused members and honor priority, days and a custom time', async t => {
  const c = coordinator();
  const wake = startClock(t);
  const custom = { ...defaults('Team/Special'), time: '10:30', days: [1] };
  await c.object.fetch(request({
    ...plan, repositories: [{ ...defaults('team/hidden'), paused: true }, custom, defaults('Other/One')],
    organizations: [{ ...defaults('Team'), priority: 'high' }],
  }));
  const calls = [];
  let members = ['Team/Hidden', 'Team/Special', 'Team/Two', 'Team/Three', 'Team/Four', 'Team/Five', 'Team/Six'];
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/orgs/Team/repos');
    return Response.json(members.map(full_name => ({ ...metadata, full_name })));
  });
  c.collector.sample = ({ op, repo }) => {
    if (op === 'github-comments') return Response.json([]);
    calls.push(repo);
    return Response.json([fixture(repo)]);
  };
  await wake(c);
  assert.deepEqual(calls, ['Team/Two', 'Team/Three', 'Team/Four', 'Team/Five']);
  assert.equal(c.snapshot().record.nextRun, '2026-12-14T09:25:00.000Z');
  assert.equal(c.snapshot().candidates.length, 4);
  assert.ok(c.snapshot().candidates.every(entry => !('text' in entry) && entry.vector.length === 384));
  await wake(c);
  assert.deepEqual(calls.slice(4).sort(), ['Other/One', 'Team/Six']);
  assert.equal(c.snapshot().published.groups[0].links.length, 6);
  assert.equal(c.snapshot().record.nextRun, '2026-12-14T10:30:00.000Z');
  await wake(c);
  assert.equal(calls.at(-1), 'Team/Special');
  assert.equal(c.snapshot().published.groups[0].links.length, 7);
  const view = await (await c.object.fetch(request())).text();
  assert.ok(!view.includes('vector') && !view.includes('Team/Six'));
  assert.ok(!JSON.stringify(c.snapshot().published).includes('vector'));
  assert.equal(c.snapshot().alarm, Date.parse('2026-12-15T00:00:00Z'));
  await wake(c);
  assert.equal(c.snapshot().candidates, undefined);
  members = ['Team/New'];
  await wake(c);
  assert.ok(calls.includes('Team/New'));
  assert.equal(calls.filter(s => s === 'Team/Special').length, 1);
});

test('organization cursors advance beyond page one without starving lower priority sources', async t => {
  const c = coordinator();
  const wake = startClock(t);
  const orgs = ['First', 'Second', 'Third'].map((name, i) => ({ ...defaults(name), priority: i < 2 ? 'high' : 'low' }));
  await c.object.fetch(request({ ...plan, repositories: [], organizations: orgs }));
  const seen = new Set();
  t.mock.method(globalThis, 'fetch', async url => {
    const { pathname, searchParams } = new URL(url);
    assert.ok(pathname.startsWith('/orgs/'));
    const org = pathname.split('/')[2];
    const page = Number(searchParams.get('page'));
    const names = Array.from({ length: page === 1 ? 100 : 2 }, (_, i) => org + '/repo-' + (i + 100 * (page - 1)));
    return Response.json(names.map(full_name => ({ ...metadata, full_name })));
  });
  c.collector.sample = ({ op, repo }) => {
    if (op === 'github-issues') seen.add(repo);
    return Response.json([]);
  };
  for (let i = 0; i < 78; i++) await wake(c);
  for (const org of orgs) assert.ok(seen.has(org.name + '/repo-101'));
  assert.equal(seen.size, 306);
  assert.ok(c.snapshot().record.work.every(w => w.page === 1 && w.offset === 0));
  assert.equal(c.snapshot().record.nextRun, '2026-12-15T09:10:00.000Z');
});

test('AI usage survives edits, is charged for failed calls and resets with UTC date', async t => {
  const c = coordinator();
  const wake = startClock(t);
  const sources = Array.from({ length: 6 }, (_, i) => defaults('Team/Tool' + i));
  const body = { ...plan, repositories: sources, budget: 2 };
  await c.object.fetch(request(body));
  let charged = 0;
  c.collector.embed = items => { charged += items.length; return new Response(null, { status: 503 }); };
  c.collector.sample = ({ op, repo }) => Response.json(op === 'github-comments' ? [] : [fixture(repo), fixture(repo, 2)]);
  await wake(c);
  assert.equal(c.snapshot().record.status, 'failed');
  assert.equal(c.snapshot().record.used, 1);
  await c.object.fetch(request({ ...body, revision: 1 }));
  await wake(c);
  assert.equal(charged, 2);
  assert.equal(c.snapshot().record.used, 2);
  await c.object.fetch(request({ ...body, revision: 2, repositories: [defaults('Team/Extra')], time: '22:00' }));
  assert.equal(c.snapshot().record.nextRun, '2026-12-15T00:00:00.000Z');
  await wake(c);
  assert.equal(c.snapshot().record.used, 2);
  assert.equal(charged, 4);
});

test('a change clears private vectors, and a bad source cannot discard a successful source', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request({ ...plan, repositories: [defaults('Bad/Tool'), defaults('Good/Tool')] }));
  c.collector.sample = ({ op, repo }) => {
    if (repo === 'Bad/Tool') return Response.error();
    return Response.json(op === 'github-comments' ? [] : [fixture('Good/Tool')]);
  };
  await wake(c);
  assert.equal(c.snapshot().record.status, 'partial');
  assert.equal(c.snapshot().candidates.length, 1);
  assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Good/Tool/1');
  await c.object.fetch(request({ revision: 1, enabled: false }));
  assert.equal(c.snapshot().alarm, null);
  assert.equal(c.snapshot().candidates, undefined);
  assert.equal(c.snapshot().record.used, 1);
});

const scanEndpoint = 'https://painspotter.app/api/daily/scan';

function scanRequest(body) {
  return new Request(scanEndpoint, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function events(response) {
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type'), /^application\/x-ndjson/);
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  return (await response.text()).trim().split('\n').map(line => JSON.parse(line));
}

test('a deferred one-off keeps scheduling off and never retries in the background', async t => {
  const c = coordinator();
  startClock(t);
  await c.object.fetch(request({ ...plan, enabled: false }));
  c.collector.sample = () => busy();
  const scan = await events(await settings(scanRequest({ revision: 1 }), c.binding, send()));
  assert.equal(scan.at(-1).status, 'failed');
  assert.equal(scan.at(-1).more, false);
  assert.equal(c.snapshot().record.used, 0);
  assert.equal(c.snapshot().alarm, null);
  await c.object.alarm();
  assert.deepEqual(c.calls.map(({ op }) => op), ['github-issues']);
});

test('operator scan route rejects invalid access or payloads and an empty plan never seeds storage', async () => {
  const c = coordinator();
  for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'HEAD']) {
    const res = await worker.fetch(new Request(scanEndpoint, { method }), c.binding);
    assert.equal(res.status, ['GET', 'POST'].includes(method) ? 401 : 405);
  }
  for (const body of [undefined, { revision: 0 }]) {
    const res = await settings(scanRequest(body), c.binding, async () => Response.json({ ...session, roles: { isOperator: false } }));
    assert.equal(res.status, 403);
  }
  const scan = body => settings(scanRequest(body), c.binding, send());
  for (const invalid of [{}, { revision: '0' }, { revision: -1 }, { revision: 0, repositories: ['Other/Repo'] }]) {
    assert.equal((await scan(invalid)).status, 400);
  }
  assert.equal((await scan()).status, 204);
  assert.equal((await scan({ revision: 0 })).status, 422);
  assert.equal(c.snapshot().record, undefined);
  await c.object.alarm();
  assert.equal(c.snapshot().record, undefined);
  await c.object.fetch(request({ ...plan, enabled: false, budget: null }));
  assert.equal((await scan({ revision: 1 })).status, 422);
  await c.object.fetch(request({ ...plan, revision: 1, enabled: false, repositories: [{ ...defaults('Team/Hidden'), paused: true }] }));
  assert.equal((await scan({ revision: 2 })).status, 422);
  await c.object.alarm();
  assert.equal(c.snapshot().alarm, null);
  assert.deepEqual(c.calls, []);
});

test('one-off without a calendar streams and publishes one priority batch, leaving scheduling off', async t => {
  const c = coordinator();
  startClock(t);
  const names = ['One', 'Two', 'Three', 'Four', 'Five'];
  const repositories = names.map(name => defaults('Team/' + name));
  repositories[0].paused = true;
  repositories[4].priority = 'high';
  await c.object.fetch(request({ ...blankPlan(), revision: 0, repositories, budget: 6 }));
  const scan = body => settings(scanRequest(body), c.binding, send());
  assert.equal((await scan({ revision: 0 })).status, 409);
  c.collector.sample = ({ op, repo }) => Response.json(op === 'github-comments' ? [] : [fixture(repo)]);
  const result = await events(await scan({ revision: 1 }));
  assert.equal(result[0].stage, 'starting');
  assert.equal(result[0].mode, 'manual');
  assert.deepEqual(result.filter(e => e.stage === 'repository').map(e => e.name),
    ['Team/Five', 'Team/Two', 'Team/Three', 'Team/Four']);
  assert.deepEqual(result.filter(e => e.stage === 'checked').map(e => e.completed), [1, 2, 3, 4]);
  assert.deepEqual(result.slice(-3).map(e => e.stage), ['grouping', 'publishing', 'complete']);
  assert.equal(result.at(-1).status, 'success');
  assert.equal(result.at(-1).inputs, 4);
  assert.equal(result.at(-1).total, 4);
  assert.deepEqual(result.at(-1).report, c.snapshot().published);
  assert.ok(c.snapshot().published.groups.length);
  assert.doesNotMatch(JSON.stringify(result), /vector|Search results fail|user|token|Bearer|Team\/One/);
  assert.equal(c.snapshot().record.enabled, false);
  assert.equal(c.snapshot().record.nextRun, null);
  assert.equal(c.snapshot().alarm, null);
  assert.equal(c.snapshot().candidates, undefined);
  const retry = await scan({ revision: 1 });
  assert.equal(retry.status, 429);
  assert.equal((await retry.json()).error, 'cooldown');
  assert.equal(c.snapshot().record.used, 4);
  assert.equal(c.snapshot().record.batches, 1);
});

test('observer can join a scheduled or manual scan and disconnect without starting another batch', async t => {
  startClock(t);
  for (const manual of [true, false]) {
    const c = coordinator();
    await c.object.fetch(request(plan));
    const at = c.snapshot().alarm;
    if (!manual) Date.now.mock.mockImplementation(() => at);
    const entered = Promise.withResolvers();
    const available = Promise.withResolvers();
    const sample = t.mock.method(c.collector, 'sample', () => Response.json([]));
    sample.mock.mockImplementationOnce(async () => { entered.resolve(); await available.promise; return Response.json([]); });
    const scan = body => settings(scanRequest(body), c.binding, send());
    const started = manual ? await scan({ revision: 1 }) : c.object.alarm();
    await entered.promise;
    if (manual) await started.body.cancel();
    const observed = await scan();
    const busy = await scan({ revision: 1 });
    assert.equal(busy.status, 409);
    assert.equal((await busy.json()).error, 'running');
    available.resolve();
    const result = await events(observed);
    await started;
    assert.equal(result[0].stage, 'repository');
    assert.equal(result[0].mode, manual ? 'manual' : 'scheduled');
    assert.equal(result.at(-1).status, 'success');
    assert.deepEqual(result.at(-1).report.groups, []);
    assert.equal((await scan()).status, 204);
    assert.equal(c.snapshot().record.batches, 1);
    assert.ok(c.snapshot().record.enabled);
    assert.ok(c.snapshot().alarm >= Date.now() + 15 * 60000);
    assert.deepEqual(c.calls.map(({ op }) => op), ['github-issues', 'github-comments']);
  }
});

test('manual scan honors org exclusions and AI limit, returns only validated report on partial success', async t => {
  const c = coordinator();
  startClock(t, '2026-12-14T09:00:12.123Z');
  await c.object.fetch(request({ ...plan, budget: 1, organizations: [defaults('Team')],
    repositories: [{ ...defaults('Team/Blocked'), paused: true }] }));
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/orgs/Team/repos');
    return Response.json(['Team/Blocked', 'Team/Visible', 'Team/Missing'].map(full_name => ({ ...metadata, full_name })));
  });
  c.collector.sample = ({ op, repo }) => {
    if (repo === 'Team/Missing') {
      return op === 'github-comments' ? Response.error() : Response.json([fixture(repo)]);
    }
    assert.equal(repo, 'Team/Visible');
    return Response.json(op === 'github-comments' ? [] : [fixture(repo), fixture(repo, 2)]);
  };
  const scan = () => settings(scanRequest({ revision: 1 }), c.binding, send());
  const result = await events(await scan());
  assert.ok(result.some(e => e.stage === 'discovery'));
  assert.ok(!JSON.stringify(result).includes('Team/Blocked'));
  assert.equal(result.at(-1).status, 'partial');
  assert.deepEqual(result.at(-1).report.groups[0].links.map(link => link.ref), ['Team/Visible/1']);
  assert.equal(c.snapshot().record.used, 1);
  assert.deepEqual(c.calls, [
    ...['Team/Visible', 'Team/Missing'].flatMap(repo =>
      ['github-issues', 'github-comments'].map(op => ({ op, repo, since: new Date(Date.now() - 7 * 86400000).toISOString() }))),
    { op: 'embed', items: [{ ref: 'Team/Visible/1', text: fixture('Team/Visible').title }] },
  ]);
  assert.equal((await (await scan()).json()).error, 'limit');
});

test('scheduled and manual scans use the same provider contract and publish only successful issue threads', async t => {
  const wake = startClock(t);
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected outbound request'));
  for (const manual of [true, false]) {
    const calls = [];
    const contentProvider = {
      sharePublic: true,
      async collect({ repo, since }, signal) {
        assert.equal(Date.parse(since), Date.now() - 7 * 86400000);
        assert.equal(signal.aborted, false);
        calls.push(repo);
        if (repo === 'Team/Unavailable') throw Error('provider details');
        const entry = (number, comment, minutes) => {
          const ref = repo + '/' + number + (comment ? '/' + comment : '');
          const [reference] = parseSources('#sources=' + ref, true);
          const [owner, name] = repo.split('/');
          return {
            ...githubIssueIdentity({ owner, repo: name, issue: number, comment }),
            text: 'I cannot load search results in the editor.',
            payload: { reference, time: Date.now() - minutes * 60000, human: true },
          };
        };
        const issue = entry(1, undefined, 60);
        const reply = entry(1, 456, 30);
        return { items: [issue, reply, reply, entry(2, undefined, 8 * 1440)] };
      },
    };
    const c = coordinator({ contentProvider });
    await c.object.fetch(request({ ...plan, repositories: [defaults('Team/Available'), defaults('Team/Unavailable')] }));
    let progress = [];
    if (manual) {
      progress = await events(await settings(scanRequest({ revision: 1 }), c.binding, send()));
      assert.deepEqual(progress.filter(event => event.stage === 'repository').map(event => event.name), calls);
      assert.equal(progress.at(-1).status, 'partial');
      assert.doesNotMatch(JSON.stringify(progress), /provider details/);
    } else {
      await wake(c);
    }
    const { record, published } = c.snapshot();
    assert.deepEqual(calls, ['Team/Available', 'Team/Unavailable']);
    assert.equal(record.status, 'partial');
    assert.equal(record.used, 1);
    assert.deepEqual(published.groups.flatMap(group => group.links.map(link => link.ref)), ['Team/Available/1/456']);
    assert.deepEqual(c.calls, [{ op: 'embed', items: [{ ref: 'Team/Available/1/456', text: 'I cannot load search results in the editor.' }] }]);
    assert.doesNotMatch(JSON.stringify(published), /search results in the editor|provider details/);
  }
});

test('failed or cancelled manual scans never stream a stale report or provider details', async t => {
  startClock(t);
  const direct = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected outbound request'));
  const c = coordinator();
  const sample = t.mock.method(c.collector, 'sample', async () => { throw Error('provider details'); });
  await c.object.fetch(request(plan));
  const scan = revision => settings(scanRequest({ revision }), c.binding, send());
  const failed = await events(await scan(1));
  assert.equal(failed.at(-1).status, 'failed');
  assert.ok(!JSON.stringify(failed).includes('provider details'));
  assert.equal(failed.at(-1).report, undefined);
  assert.deepEqual(c.calls.map(({ op }) => op), ['github-issues']);
  assert.equal(direct.mock.callCount(), 0);
  const later = Date.now() + 15 * 60000;
  Date.now.mock.mockImplementation(() => later);
  sample.mock.mockImplementationOnce(async () => {
    await c.object.fetch(request({ revision: 1, enabled: false }));
    return Response.json([]);
  });
  const cancelled = (await events(await scan(1))).at(-1);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.revision, 2);
  assert.equal(c.snapshot().published, undefined);
  assert.equal(c.snapshot().alarm, null);
});

test('editor compares schedule days as sets, including repository-specific overrides', () => {
  const saved = { days: [0, 1, 2, 3, 4, 5, 6], repositories: [{ ...defaults('Team/A'), days: [0, 2] }] };
  const draft = { days: [1, 2, 3, 4, 5, 6, 0], repositories: [{ ...defaults('Team/A'), days: [2, 0] }] };
  assert.equal(planChanged(draft, saved), false);
  assert.equal(planChanged({ ...draft, days: [1, 2] }, saved), true);
  assert.equal(planChanged({ ...draft, repositories: [] }, saved), true);
  assert.deepEqual(saved.days, [0, 1, 2, 3, 4, 5, 6]);
});

test('paused or disconnected collector skips organization discovery and preserves scheduled work', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request({ ...plan, repositories: [], organizations: [defaults('Team')] }));
  const before = c.snapshot().record;
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
  c.collector.availability = () => Response.json({ ok: true, active: false });
  await wake(c);
  assert.equal(c.snapshot().alarm, Date.now() + 60 * 60000);
  assert.equal(c.snapshot().record.status, 'never');
  assert.equal(c.snapshot().record.lastRun, null);
  assert.equal(c.snapshot().record.used, 0);
  assert.equal(c.snapshot().record.batches, 0);
  assert.equal(c.snapshot().record.enabled, true);
  assert.deepEqual(c.snapshot().record.work, before.work);
  assert.deepEqual(c.snapshot().record.organizations, before.organizations);
  assert.equal(c.snapshot().published, undefined);
  assert.deepEqual(c.calls, []);
  await c.object.alarm();
  assert.equal(c.availability.length, 1);
  assert.equal(c.snapshot().alarm, Date.now() + 60 * 60000);

  const scan = await events(await settings(scanRequest({ revision: 1 }), c.binding, send()));
  assert.equal(scan.at(-1).status, 'module-paused');
  assert.deepEqual(c.calls, []);
  assert.equal(c.snapshot().record.batches, 0);
  assert.equal(c.availability.length, 2);

  globalThis.fetch.mock.mockImplementation(async url => {
    assert.equal(new URL(url).pathname, '/orgs/Team/repos');
    return Response.json([{ ...metadata, full_name: 'Team/Public' }]);
  });
  c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
  c.collector.availability = () => Response.json({ ok: true, active: true });
  await wake(c);
  assert.equal(c.snapshot().record.status, 'success');
  assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Team/Public/1');
});

test('only the exact legacy unknown-operation reply allows collection without an availability signal', async t => {
  const c = coordinator();
  startClock(t);
  await c.object.fetch(request({ ...plan, enabled: false }));
  c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
  for (const availability of [
    () => Response.error(),
    () => Response.json({ error: 'invalid_operation' }, { status: 503 }),
    () => Response.json({ error: 'invalid_request' }, { status: 400 }),
    () => Response.json({ ok: true }),
  ]) {
    c.collector.availability = availability;
    const scan = await events(await settings(scanRequest({ revision: 1 }), c.binding, send()));
    assert.equal(scan.at(-1).status, 'module-unavailable');
    assert.equal(c.snapshot().record.lastRun, null);
    assert.deepEqual(c.calls, []);
  }
  c.collector.availability = () => Response.json({ error: 'invalid_operation' }, { status: 400 });
  const scan = await events(await settings(scanRequest({ revision: 1 }), c.binding, send()));
  assert.equal(scan.at(-1).status, 'success');
  assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Example/Public/1');
});

test('a settings change while availability is pending cancels the old run before admission', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request({ ...plan, repositories: [], organizations: [defaults('Team')] }));
  const availability = Promise.withResolvers();
  const querying = Promise.withResolvers();
  c.collector.availability = () => { querying.resolve(); return availability.promise; };
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
  const running = wake(c);
  await querying.promise;
  const change = await c.object.fetch(request({ ...blankPlan(), revision: 1 }));
  assert.equal(change.status, 200);
  availability.resolve(Response.json({ ok: true, active: true }));
  await running;
  assert.equal(c.snapshot().alarm, null);
  assert.equal(c.snapshot().record.revision, 2);
  assert.equal(c.snapshot().record.enabled, false);
  assert.equal(c.snapshot().record.status, 'never');
  assert.equal(c.snapshot().record.used, 0);
  assert.deepEqual(c.snapshot().record.organizations, []);
  assert.deepEqual(c.calls, []);
});

test('scheduled wake survives an overlapping manual preflight when collection cannot run', async t => {
  for (const [status, response, minutes] of [
    ['module-paused', () => Response.json({ ok: true, active: false }), 60],
    ['module-unavailable', () => Response.error(), 15],
  ]) {
    await t.test(status, async t => {
      const c = coordinator();
      const wake = startClock(t);
      await c.object.fetch(request(plan));
      const due = c.snapshot().alarm;
      Date.now.mock.mockImplementation(() => due - 1);
      const admission = Promise.withResolvers();
      const querying = Promise.withResolvers();
      c.collector.availability = () => { querying.resolve(); return admission.promise; };
      const scan = await settings(scanRequest({ revision: 1 }), c.binding, send());
      const progress = events(scan);
      await querying.promise;
      Date.now.mock.mockImplementation(() => due);
      await c.object.alarm();
      assert.ok(c.snapshot().alarm > due);
      admission.resolve(response());
      assert.equal((await progress).at(-1).status, status);
      assert.equal(c.snapshot().alarm, due + minutes * 60000);
      assert.equal(c.snapshot().record.work[0].due, due);
      assert.equal(c.snapshot().record.used, 0);
      assert.equal(c.snapshot().record.batches, 0);
      assert.deepEqual(c.calls, []);
      c.collector.availability = () => Response.json({ ok: true, active: true });
      c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
      await wake(c);
      assert.equal(c.snapshot().record.status, 'success');
      assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Example/Public/1');
    });
  }
});

const moduleRefusal = (error = 'module_paused') => Response.json({ error }, { status: 503 });

test('explicit module admission refusals preserve scheduled source work and AI quota', async t => {
  for (const operation of ['github-issues', 'github-comments', 'embed']) {
    await t.test(operation, async t => {
      const c = coordinator();
      const wake = startClock(t);
      await c.object.fetch(request(plan));
      c.collector.sample = ({ repo, op }) => op === operation ? moduleRefusal('module_disconnected')
        : Response.json(op === 'github-issues' ? [fixture(repo)] : []);
      const embed = c.collector.embed;
      if (operation === 'embed') c.collector.embed = () => moduleRefusal();
      await wake(c);
      assert.equal(c.snapshot().record.status, 'module-paused');
      assert.equal(c.snapshot().record.used, 0);
      assert.equal(c.snapshot().record.batches, 1);
      assert.equal(c.snapshot().published, undefined);
      assert.equal(c.snapshot().alarm, Date.now() + 60 * 60000);
      assert.equal(c.snapshot().record.work[0].due, c.snapshot().alarm);
      c.collector.embed = embed;
      c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues' ? [fixture(repo)] : []);
      await wake(c);
      assert.equal(c.snapshot().record.status, 'success');
      assert.equal(c.snapshot().record.used, 1);
      assert.equal(c.snapshot().published.groups[0].links[0].ref, 'Example/Public/1');
    });
  }
});

test('a mid-batch module pause charges only the accepted embedding inputs', async t => {
  const c = coordinator();
  const wake = startClock(t);
  await c.object.fetch(request(plan));
  c.collector.sample = ({ repo, op }) => Response.json(op === 'github-issues'
    ? Array.from({ length: 25 }, (_, i) => fixture(repo, i + 1)) : []);
  const embed = c.collector.embed;
  c.collector.embed = items => items.length === 20 ? embed(items) : moduleRefusal();
  await wake(c);
  assert.equal(c.snapshot().record.status, 'partial');
  assert.equal(c.snapshot().record.used, 20);
  assert.equal(c.snapshot().candidates.length, 20);
  assert.equal(c.snapshot().alarm, Date.now() + 60 * 60000);
  c.collector.embed = embed;
  await wake(c);
  assert.equal(c.snapshot().record.used, 25);
  assert.deepEqual(c.calls.filter(({ op }) => op === 'embed').map(({ items }) => items.length), [20, 5, 5]);
});
