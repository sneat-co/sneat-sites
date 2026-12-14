// Firebase can finish after the sign-in form stops waiting. Only a result that
// the form is still waiting for may reach the site's operator access check.
export function createOperatorSession(auth) {
  let pending;
  let signedIn;

  function authenticate(action) {
    return async (...parameters) => {
      const signal = parameters.pop();
      if (signal.aborted) return;
      pending = signal;
      try {
        const { user } = await action(...parameters);
        if (signal.aborted) {
          if (signedIn && auth.currentUser === user && signedIn !== user) {
            await auth.updateCurrentUser(signedIn);
          }
          return;
        }
        signedIn = user;
        return user;
      } finally {
        if (pending === signal) pending = undefined;
        // A newer attempt still has first claim on the Firebase session.
        if (!signedIn && !pending && auth.currentUser) {
          try { await auth.signOut(); } catch { /* No site session was opened. */ }
        }
      }
    };
  }

  function logOut() {
    signedIn = undefined;
    return auth.signOut();
  }

  return { authenticate, logOut };
}
