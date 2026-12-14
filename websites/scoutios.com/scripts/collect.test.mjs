import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

const endpoint = 'https://scoutios.com/api/collect';
const headers = { Authorization: 'Bearer fixture.jwt.sig', 'Content-Type': 'application/json' };
const post = (url = endpoint, init = {}) => new Request(url, { method: 'POST', headers, body: '{"op":"health"}', ...init });

test('only the fixed POST relays bounded JSON and bearer credentials to the host service', async () => {
  let calls = 0;
  const env = {
    SCOUTIOS: { async fetch(request) {
      calls++;
      assert.equal(request.url, 'https://scoutios.internal/v1/host');
      assert.equal(request.method, 'POST');
      assert.equal(request.redirect, 'manual');
      assert.deepEqual(Object.fromEntries(request.headers), {
        authorization: headers.Authorization,
        'content-type': headers['Content-Type'],
      });
      assert.deepEqual(await request.json(), { op: 'health' });
      return Response.json({ ok: true }, { headers: { 'Set-Cookie': 'discard=1', 'Access-Control-Allow-Origin': '*' } });
    } },
  };
  const response = await worker.fetch(post(endpoint, {
    headers: { ...headers, Cookie: 'private=1', 'X-Forwarded-Host': 'example.org', Origin: 'https://example.org' },
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Set-Cookie'), null);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
  for (const url of [endpoint + '?', endpoint + '?target=/v1/collect', endpoint.replace('https:', 'http:'), endpoint.replace('scoutios.com', 'other.example')]) {
    assert.equal((await worker.fetch(post(url), env)).status, 404);
  }
  for (const method of ['GET', 'HEAD', 'OPTIONS', 'PUT']) {
    const denied = await worker.fetch(new Request(endpoint, { method }), env);
    assert.equal(denied.status, 405);
    assert.equal(denied.headers.get('Allow'), 'POST');
  }
  for (const value of ['', 'Basic fixture', 'Bearer first, Bearer second', 'Bearer ' + 'x'.repeat(16385)]) {
    assert.equal((await worker.fetch(post(endpoint, { headers: { ...headers, Authorization: value } }), env)).status, 401);
  }
  assert.equal((await worker.fetch(post(endpoint, { headers: { Authorization: headers.Authorization } }), env)).status, 415);
  assert.equal((await worker.fetch(post(), {})).status, 503);
  assert.equal(calls, 1);
});

test('reads streaming UTF-8 by byte count and accepts JSON objects only', async () => {
  let calls = 0;
  const env = { SCOUTIOS: { async fetch(request) {
    calls++;
    assert.equal(new TextEncoder().encode(await request.text()).length, 4096);
    return Response.json({ ok: true });
  } } };
  const stream = (chunks) => post(endpoint, {
    body: new ReadableStream({ start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    } }),
    duplex: 'half',
  });
  const exact = new TextEncoder().encode('{"x":"' + 'é'.repeat(2044) + '"}');
  assert.equal((await worker.fetch(stream([exact.slice(0, 7), exact.slice(7)]), env)).status, 200);
  assert.equal((await worker.fetch(stream([exact, new Uint8Array([32])]), env)).status, 413);
  assert.equal((await worker.fetch(stream([new Uint8Array([123, 255, 125])]), env)).status, 400);
  for (const body of [null, '[{}]', 'null', 'true', '1', '""', '{"x":']) {
    assert.equal((await worker.fetch(post(endpoint, { body }), env)).status, 400);
  }
  assert.equal((await worker.fetch(post(endpoint, { headers: { ...headers, 'Content-Length': '4097' } }), env)).status, 413);
  assert.equal(calls, 1);
});

test('strips upstream response headers except timing on a busy reply and refuses redirects', async () => {
  const send = (fetch) => worker.fetch(post(), { SCOUTIOS: { fetch } });
  const redirect = await send(async () => Response.redirect('https://example.org', 307));
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.get('Location'), null);
  assert.equal((await send(async () => { throw Error('private upstream details'); })).status, 502);
  assert.equal((await send(async () => Response.error())).status, 502);
  assert.equal((await send(async () => Response.json({ error: 'unauthorized' }, { status: 401 }))).status, 401);
  const busy = await send(async () => Response.json({ error: 'provider_busy' }, {
    status: 503, headers: { 'Retry-After': '60', 'Set-Cookie': 'discard=1' },
  }));
  assert.equal(busy.status, 503);
  assert.equal(busy.headers.get('Retry-After'), '60');
  assert.equal(busy.headers.get('Set-Cookie'), null);
});

test('forwards all asset and non-relay paths to the existing asset worker verbatim', async () => {
  const asset = new Response('asset', { headers: { 'X-Frame-Options': 'DENY' } });
  for (const path of ['/', '/privacy/', '/styles.css', '/missing', '/api/collect/', '/api/other', '/v1/collect']) {
    const request = new Request('https://scoutios.com' + path);
    const env = {
      ASSETS: { fetch(input) { assert.equal(input, request); return asset; } },
      SCOUTIOS: { fetch() { assert.fail('Unexpected collector request'); } },
    };
    assert.equal(await worker.fetch(request, env), asset);
  }
});
