import { initializeApp } from '@firebase/app';
import {
  browserPopupRedirectResolver, createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider,
  initializeAuth, inMemoryPersistence, OAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut,
} from '@firebase/auth';
import { sneatAuthConfig } from '../../painspotter.app/src/auth-config.js';

const app = initializeApp(sneatAuthConfig);
const auth = initializeAuth(app, { persistence: inMemoryPersistence });

// Keep the same providers and requested scopes as the Sneat Co. sign-in card.
function providerFor(name) {
  switch (name) {
    case 'google': {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return provider;
    }
    case 'github':
      return new GithubAuthProvider();
    case 'apple': {
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      return provider;
    }
    case 'microsoft': {
      const provider = new OAuthProvider('microsoft.com');
      provider.setCustomParameters({ prompt: 'select_account' });
      return provider;
    }
    default:
      throw new Error('Unsupported sign-in provider');
  }
}

export async function signIn(name) {
  const result = await signInWithPopup(auth, providerFor(name), browserPopupRedirectResolver);
  return result.user;
}

export async function signInEmail(email, password, create) {
  const action = create ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  const result = await action(auth, email, password);
  return result.user;
}

export function sendPasswordReset(email) {
  return sendPasswordResetEmail(auth, email);
}

export function logOut() {
  return signOut(auth);
}
