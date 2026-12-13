import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { GitHubHarvester } from '../src/index.js';
import { settings, validate } from '../src/settings.js';
import { nextRun, repository } from '../public/daily/settings/plan.js';

const endpoint = 'https://painspotter.app/api/daily/settings';
const plan = {
  revision: 0, repositories: ['Example/Public'], days: [1, 2, 3, 4, 5], time: '09:10', enabled: true,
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

function coordinator() {
  const ops = [];
  let record;
  let alarm;
  let published;
  const storage = {
    async get(key) {
      assert.equal(key, 'settings');
      ops.push('read');
      return structuredClone(record);
    },
    async put(key, data) {
      assert.equal(key, 'settings');
      ops.push('write');
      record = structuredClone(data);
    },
    async setAlarm(at) { alarm = at; },
    async deleteAlarm() { alarm = null; },
  };
  const ctx = { storage, blockConcurrencyWhile: task => task() };
  const env = {
    REPORT: { async put(key, value, options) {
      assert.equal(key, 'daily:github:v1');
      assert.equal(options.expirationTtl, 604800);
      published = JSON.parse(value);
    } },
    AI: { async run(_, { text }) { return { data: text.map(() => Array(384).fill(1)) }; } },
  };
  const object = new GitHubHarvester(ctx, env);
  return {
    ops, object, env, snapshot: () => ({ record, alarm, published }),
    binding: { HARVESTER: { getByName(name) {
      assert.equal(name, 'public-github');
      return { fetch(url, opts) {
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
    { repositories: [] }, { repositories: ['a/b', 'A/B'] }, { repositories: ['x/y', 'a/b', 'c/d', 'e/f'] },
    { repositories: ['a/..'] }, { enabled: 1 }, { enabled: 'false' }, { revision: undefined },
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
  assert.deepEqual(ops, []);
});

test('view stays empty without seeding, saves canonical names, rejects stale edits and cancels alarms on pause', async () => {
  const { binding, snapshot, ops, object } = coordinator();
  const api = body => settings(request(body), binding, send());
  const blank = await (await api()).json();
  assert.deepEqual(blank, {
    revision: 0, enabled: false, repositories: [], time: '', days: [], nextRun: null, lastRun: null, status: 'never',
  });
  assert.deepEqual(ops, ['read']);
  assert.equal(snapshot().record, undefined);
  const saved = await (await api({ ...plan, repositories: ['https://github.com/example/public/'] })).json();
  assert.deepEqual(saved.repositories, plan.repositories);
  assert.deepEqual(ops, ['read', 'read', 'write']);
  assert.equal(saved.revision, 1);
  assert.equal(Date.parse(saved.nextRun), snapshot().alarm);
  assert.equal((await api(plan)).status, 409);
  assert.deepEqual(saved, snapshot().record);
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
  return { enabled: false, repositories: [], days: [], time: '' };
}

test('wake-up claims one UTC date, publishes only once and rearms before scanning', async t => {
  const { object, snapshot, ops } = coordinator();
  const date = Date.parse('2026-12-14T09:00:00Z');
  t.mock.method(Date, 'now', () => date);
  await object.fetch(request(plan));
  const when = snapshot().alarm;
  await object.alarm();
  assert.equal(snapshot().alarm, when);
  Date.now.mock.mockImplementation(() => when);
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);
    assert.equal(new Headers(options.headers).has('Authorization'), false);
    assert.ok(snapshot().alarm > when);
    assert.equal(snapshot().record.status, 'running');
    return Response.json(url.includes('/comments') ? [] : [{
      user: { type: 'User', login: 'sample' }, number: 123,
      html_url: 'https://github.com/Example/Public/issues/123',
      created_at: new Date(date).toISOString(), title: 'Search results fail to load in the editor.',
    }]);
  });
  ops.length = 0;
  await object.alarm();
  assert.deepEqual(ops, ['read', 'write', 'read', 'write']);
  assert.equal(snapshot().record.status, 'success');
  assert.equal(snapshot().published.groups[0].links[0].ref, 'Example/Public/123');
  assert.equal(snapshot().record.nextRun, '2026-12-15T09:10:00.000Z');
  await object.alarm();
  assert.equal(calls.length, 2);
});

test('pause during an in-flight scan prevents stale publication, failed scans leave KV alone', async t => {
  const { object, snapshot } = coordinator();
  const date = Date.parse('2026-12-14T09:00:00Z');
  t.mock.method(Date, 'now', () => date);
  await object.fetch(request(plan));
  Date.now.mock.mockImplementation(() => date + 600000);
  t.mock.method(globalThis, 'fetch', async () => Response.error());
  await object.alarm();
  assert.equal(snapshot().record.status, 'failed');
  assert.equal(snapshot().published, undefined);
  assert.ok(snapshot().alarm > Date.now());
  Date.now.mock.mockImplementation(() => date + 86400000 + 600000);
  globalThis.fetch.mock.mockImplementationOnce(async () => {
    await object.fetch(request({ enabled: false, revision: 1 }));
    return Response.json([]);
  });
  globalThis.fetch.mock.mockImplementation(async () => Response.json([]));
  await object.alarm();
  assert.equal(snapshot().alarm, null);
  assert.equal(snapshot().record.status, 'cancelled');
  assert.equal(snapshot().published, undefined);
});
