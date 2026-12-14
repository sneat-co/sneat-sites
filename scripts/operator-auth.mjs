import { initializeApp } from '@firebase/app';
import {
  browserPopupRedirectResolver, createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider,
  initializeAuth, inMemoryPersistence, OAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup,
} from '@firebase/auth';
import { createFirebaseSignInActions } from '@sneat/auth-ui/web-component/firebase';
import { sneatAuthConfig } from '../websites/painspotter.app/src/auth-config.js';
import { createOperatorSession } from '../websites/painspotter.app/src/operator-session.js';

export { defineSneatSignIn } from '@sneat/auth-ui/web-component/browser';

const app = initializeApp(sneatAuthConfig);
const auth = initializeAuth(app, { persistence: inMemoryPersistence });
const actions = createFirebaseSignInActions(auth, {
  browserPopupRedirectResolver, createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider,
  OAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup,
});
const session = createOperatorSession(auth);

export const signInWithProvider = session.authenticate(actions.signInWithProvider);
export const signInWithEmail = session.authenticate(actions.signInWithEmail);
export const signUpWithEmail = session.authenticate(actions.signUpWithEmail);
export const resetPassword = actions.resetPassword;
export const logOut = session.logOut;
