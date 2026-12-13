import test from 'node:test';
import assert from 'node:assert/strict';
import { scanControls } from '../public/daily/settings/scan.js';

const started = '2026-01-01T10:00:00.000Z';
const cancelled = { stage: 'complete', mode: 'scheduled', started, status: 'cancelled', revision: 2 };
const stream = event => new Response(JSON.stringify(event) + '\n');

function viewer(t) {
  const elements = {};
  const node = id => elements[id] ??= {
    hidden: true, addEventListener(type, fn) { this[type] = fn; }, removeAttribute() {}, replaceChildren() {},
  };
  globalThis.document = { getElementById: node };
  const state = {
    user: { getIdToken: async () => 'fixture' }, dirty: true,
    current: { revision: 1, status: 'running', enabled: true, lastRun: started, used: 5, budget: 10,
      repositories: [{ name: 'Team/App' }], organizations: [] },
  };
  const rendered = [];
  const controls = scanControls(() => state, () => rendered.push(state.current.status));
  const check = () => node('scan-reconnect').click();
  t.after(() => {
    state.current = null;
    controls.sync();
    delete globalThis.document;
  });
  return { state, controls, node, check, rendered };
}

test('remote cancellation ends the running label and requests reload without replacing the draft', async t => {
  const { state, node, check, rendered } = viewer(t);
  t.mock.method(globalThis, 'fetch', async () => stream(cancelled));
  await check();
  assert.deepEqual(rendered, ['cancelled']);
  assert.equal(state.current.revision, 1);
  assert.equal(state.dirty, true);
  assert.match(node('scan-status').textContent, /cancelled/i);
  assert.match(node('scan-hint').textContent, /reload/i);
  assert.equal(node('reload').hidden, false);
  assert.equal(node('scan-now').disabled, true);
});

for (const timing of ['before', 'after']) {
  test('local pause ' + timing + ' cancellation needs no reload or counter reset', async t => {
    const { state, controls, node, check } = viewer(t);
    const pause = () => {
      state.current = { ...state.current, revision: 2, enabled: false, status: 'cancelled', nextRun: null };
      controls.loaded();
      controls.sync();
    };
    t.mock.method(globalThis, 'fetch', async () => {
      if (timing === 'before') pause();
      return stream(cancelled);
    });
    await check();
    if (timing === 'after') pause();
    assert.equal(state.current.status, 'cancelled');
    assert.equal(state.current.used, 5);
    assert.equal(state.current.nextRun, null);
    assert.equal(node('reload').hidden, true);
    assert.doesNotMatch(node('scan-hint').textContent, /reload/i);
  });
}

test('disconnected observer gets the current cancellation status on an idle reconnect', async t => {
  const { state, node, check, rendered } = viewer(t);
  const responses = [new Response(''), new Response(null, { status: 204 }),
    Response.json({ ...state.current, revision: 2, status: 'cancelled', repositories: [] })];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    assert.equal(init.method ?? 'GET', 'GET');
    return responses.shift();
  });
  await check();
  assert.equal(state.current.status, 'unknown');
  assert.match(node('scan-status').textContent, /disconnected/i);
  await check();
  assert.deepEqual(rendered, ['unknown', 'cancelled']);
  assert.equal(state.current.repositories[0].name, 'Team/App');
  assert.equal(node('reload').hidden, false);
});

test('older buffered results cannot replace saved settings or a newer run', async t => {
  const { state, node, check, rendered } = viewer(t);
  t.mock.method(globalThis, 'fetch', async () => {
    state.current = { ...state.current, revision: 3, status: 'cancelled' };
    return stream({ ...cancelled, status: 'success', report: { groups: [] }, used: 1 });
  });
  await check();
  assert.deepEqual(rendered, []);
  assert.equal(state.current.used, 5);
  assert.equal(node('scan-report').hidden, true);
  assert.equal(node('reload').hidden, true);
});
