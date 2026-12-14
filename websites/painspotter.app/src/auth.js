import { initializeApp } from '@firebase/app';
import {
  browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth,
  inMemoryPersistence, signInWithPopup, signOut,
} from '@firebase/auth';
import { sneatAuthConfig } from './auth-config.js';

// Keep this operator session in memory only, even on a shared browser.
const app = initializeApp(sneatAuthConfig);
const auth = initializeAuth(app, { persistence: inMemoryPersistence });

export async function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  return result.user;
}

export function logOut() {
  return signOut(auth);
}
