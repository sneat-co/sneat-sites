import assert from 'node:assert/strict';
import test from 'node:test';

import worker from './worker.js';

const expectedPublicConfig = {
  apiKey: 'AIzaSyCeQu1WC182yD0VHrRm4nHUxVf27fY-MLQ',
  projectId: 'sneat-eur3-1',
  appId: '1:588648831063:web:303af7e0c5f8a7b10d6b12',
  messagingSenderId: '588648831063',
  measurementId: 'G-TYBDTV738R',
};

test('serves Firebase initialization JSON with the request host as authDomain', async () => {
  const response = await worker.fetch(
    new Request('https://sneat.work/__/firebase/init.json'),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual(await response.json(), {
    ...expectedPublicConfig,
    authDomain: 'sneat.work',
  });
});

test('responds to HEAD initialization requests without a body', async () => {
  const response = await worker.fetch(
    new Request('https://sneat.work/__/firebase/init.json', { method: 'HEAD' }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(await response.text(), '');
});

test('does not proxy unsupported initialization methods', async (t) => {
  const originalFetch = globalThis.fetch;
  let fetched = false;
  globalThis.fetch = async () => {
    fetched = true;
    return new Response('unexpected');
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = await worker.fetch(
    new Request('https://sneat.work/__/firebase/init.json', { method: 'POST' }),
  );

  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'GET, HEAD');
  assert.equal(fetched, false);
});

test('continues to proxy every other reserved Firebase path', async (t) => {
  const originalFetch = globalThis.fetch;
  let forwardedUrl;
  globalThis.fetch = async (url) => {
    forwardedUrl = url;
    return new Response('helper');
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = await worker.fetch(
    new Request('https://sneat.work/__/auth/handler?mode=redirect'),
  );

  assert.equal(await response.text(), 'helper');
  assert.equal(
    forwardedUrl,
    'https://sneat-eur3-1.firebaseapp.com/__/auth/handler?mode=redirect',
  );
});
