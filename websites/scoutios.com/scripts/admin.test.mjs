import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';
import { adminApi } from '../src/admin-api.js';

const origin = 'https://scoutios.com';
const base = origin + '/api/admin/';
const auth = 'Bearer test-operator';
const request = (path, method, headers = { Authorization: auth }, data) => new Request(base + path, {
  method, headers, body: data === undefined ? undefined : JSON.stringify(data),
});
const noUpstream = () => assert.fail('Upstream should not be called');

const changes = { Authorization: auth, Origin: origin, 'Content-Type': 'application/json' };
const module = { revision: 2, module: 'painspotter', state: 'paused' };

test('admin routes reject unauthorized, cross-origin, wrong method and upstream selection requests', async () => {
  const endpoints = ['modules', 'sources', 'github-watches', 'daily'];
  for (const route of endpoints) {
    assert.equal((await adminApi(request(route, 'GET', {}), {}, noUpstream)).status, 401);
    assert.equal((await adminApi(request(route, 'GET', { Authorization: 'Bearer a, Bearer b' }), {}, noUpstream)).status, 401);
    assert.equal((await adminApi(request(route, 'GET', { Authorization: auth, Origin: 'https://other.example' }), {}, noUpstream)).status, 403);
    assert.equal((await adminApi(request(route, 'OPTIONS'), {}, noUpstream)).status, 405);
    assert.equal((await adminApi(request(route + '?user=someone', 'GET'), {}, noUpstream)).status, 404);
  }
  const unauthorized = await worker.fetch(request('modules', 'GET', {}), { SCOUTIOS: { fetch: noUpstream } });
  assert.equal(unauthorized.status, 401);
  assert.equal((await adminApi(request('arbitrary-target', 'GET'), {}, noUpstream)).status, 404);
  assert.equal((await adminApi(request('modules', 'PUT', { ...changes, Origin: 'null' }, module), {}, noUpstream)).status, 403);
  assert.equal((await adminApi(request('modules', 'PUT', { ...changes, 'Sec-Fetch-Site': 'cross-site' }, module), {}, noUpstream)).status, 403);
  assert.equal((await adminApi(request('modules', 'PUT', { Authorization: auth }, module), {}, noUpstream)).status, 403);
  assert.equal((await adminApi(request('modules', 'PUT', { ...changes, 'Content-Type': 'text/plain' }, module), {}, noUpstream)).status, 415);
  assert.equal((await adminApi(request('modules', 'PUT', changes, ['not an object']), {}, noUpstream)).status, 400);
  assert.equal((await adminApi(request('modules', 'PUT', changes, { padding: 'x'.repeat(4096) }), {}, noUpstream)).status, 413);
  assert.equal((await adminApi(request('daily', 'PUT', changes, { action: 'start' }), {}, noUpstream)).status, 405);
  assert.equal((await adminApi(request('report', 'PUT', changes, {}), {}, noUpstream)).status, 405);
});

test('modules use their operator-authenticated binding and preserve revision conflicts', async () => {
  const env = { SCOUTIOS: { async fetch(input) {
    assert.equal(input.url, 'https://scoutios.internal/v1/modules');
    assert.equal(input.method, 'PUT');
    assert.equal(input.redirect, 'manual');
    assert.deepEqual(await input.json(), module);
    assert.deepEqual(Object.fromEntries(input.headers), {
      authorization: auth, accept: 'application/json', 'content-type': 'application/json',
    });
    return Response.json({ error: 'conflict' }, { status: 409, headers: { 'Set-Cookie': 'discard=1', 'Access-Control-Allow-Origin': '*' } });
  } } };
  const result = await adminApi(request('modules', 'PUT', changes, module), env, noUpstream);
  assert.equal(result.status, 409);
  assert.deepEqual(await result.json(), { error: 'conflict' });
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
  assert.equal(result.headers.get('Set-Cookie'), null);
  assert.equal(result.headers.get('Access-Control-Allow-Origin'), null);
});

test('product requests use fixed URLs and forward only caller credentials where required', async () => {
  const upstreams = {
    sources: 'https://painspotter.app/api/daily/settings',
    'github-watches': 'https://api.sneat.cloud/v0/riposter/github-watches',
    daily: 'https://api.sneat.cloud/v0/riposter/daily',
    report: 'https://painspotter.app/api/daily',
  };
  for (const [route, url] of Object.entries(upstreams)) {
    const send = async input => {
      assert.equal(input.url, url);
      assert.equal(input.method, 'GET');
      assert.equal(input.redirect, 'manual');
      const expected = { accept: 'application/json' };
      if (route !== 'report') expected.authorization = auth;
      assert.deepEqual(Object.fromEntries(input.headers), expected);
      return Response.json({ error: 'test' }, { status: route === 'report' ? 200 : 403 });
    };
    const input = request(route, 'GET', { ...changes, Cookie: 'private=x', 'X-User-Id': 'other-user', 'X-Forwarded-Host': 'other.example' });
    assert.equal((await adminApi(input, {}, send)).status, route === 'report' ? 200 : 403);
  }
  const send = async input => {
    assert.equal(input.url, upstreams['github-watches']);
    assert.equal(input.method, 'PUT');
    assert.equal(input.headers.get('Authorization'), auth);
    assert.deepEqual(await input.json(), { action: 'pause', version: 3, id: 2 });
    return Response.json({ watches: [], version: 4 });
  };
  assert.equal((await adminApi(request('github-watches', 'PUT', changes, { action: 'pause', version: 3, id: 2 }), {}, send)).status, 200);
  assert.equal((await adminApi(request('report', 'GET', {}), {}, async input => {
    assert.equal(input.headers.get('Authorization'), null);
    return Response.json(null);
  })).status, 200);
});

test('the relay rejects redirects and non-JSON upstream responses', async () => {
  const input = request('sources', 'GET');
  for (const output of [Response.redirect('https://other.example', 307), Response.error(), new Response('<script/>', { status: 200 })]) {
    const response = await adminApi(input, {}, async () => output);
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('Location'), null);
    assert.deepEqual(await response.json(), { error: 'upstream_unavailable' });
  }
});
