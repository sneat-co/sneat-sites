import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOperatorSession } from '../src/operator-session.js';

function fixture() {
  let signedOut = 0;
  const auth = {
    currentUser: null,
    async updateCurrentUser(user) { this.currentUser = user; },
    async signOut() { signedOut++; this.currentUser = null; },
  };
  const session = createOperatorSession(auth);
  const signIn = session.authenticate(async (provider, response) => {
    assert.equal(provider, 'google.com');
    const user = await response;
    auth.currentUser = user;
    return { user };
  });
  return { auth, session, signIn, get signedOut() { return signedOut; } };
}

test('an operator sign-in can open and explicitly clear an in-memory session', async () => {
  const app = fixture();
  const user = { uid: 'operator' };
  assert.equal(await app.signIn('google.com', user, new AbortController().signal), user);
  assert.equal(app.auth.currentUser, user);
  await app.session.logOut();
  assert.equal(app.auth.currentUser, null);
});

test('a sign-in that finishes after cancel never opens an operator session', async () => {
  const app = fixture();
  const abort = new AbortController();
  const response = Promise.withResolvers();
  const attempt = app.signIn('google.com', response.promise, abort.signal);
  abort.abort();
  response.resolve({ uid: 'late' });
  assert.equal(await attempt, undefined);
  assert.equal(app.signedOut, 1);
  assert.equal(app.auth.currentUser, null);
});

test('late cleanup leaves a new sign-in alone, then clears the old session if retry fails', async () => {
  const app = fixture();
  const abort = new AbortController();
  const old = Promise.withResolvers();
  const retry = Promise.withResolvers();
  const first = app.signIn('google.com', old.promise, abort.signal);
  abort.abort();
  const second = app.signIn('google.com', retry.promise, new AbortController().signal);
  old.resolve({ uid: 'late' });
  assert.equal(await first, undefined);
  assert.equal(app.signedOut, 0);
  const expected = assert.rejects(second, /retry cancelled/);
  retry.reject(new Error('retry cancelled'));
  await expected;
  assert.equal(app.signedOut, 1);
  assert.equal(app.auth.currentUser, null);
});

test('a late sign-in cannot replace the Firebase user from a successful retry', async () => {
  const app = fixture();
  const abort = new AbortController();
  const old = Promise.withResolvers();
  const first = app.signIn('google.com', old.promise, abort.signal);
  abort.abort();
  const operator = { uid: 'operator' };
  assert.equal(await app.signIn('google.com', operator, new AbortController().signal), operator);
  old.resolve({ uid: 'late' });
  assert.equal(await first, undefined);
  assert.equal(app.signedOut, 0);
  assert.equal(app.auth.currentUser, operator);
});
