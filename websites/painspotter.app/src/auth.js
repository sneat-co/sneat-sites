import { initializeApp } from '@firebase/app';
import {
  browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth,
  inMemoryPersistence, signInWithPopup, signOut,
} from '@firebase/auth';

// Same public Sneat App Firebase client and sign-in domain as Riposter.
// Keep this operator session in memory only, even on a shared browser.
const app = initializeApp({
  projectId: 'sneat-eur3-1',
  appId: '1:588648831063:web:303af7e0c5f8a7b10d6b12',
  apiKey: 'AIzaSyCeQu1WC182yD0VHrRm4nHUxVf27fY-MLQ',
  messagingSenderId: '588648831063',
  authDomain: 'auth.sneat.co',
});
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
