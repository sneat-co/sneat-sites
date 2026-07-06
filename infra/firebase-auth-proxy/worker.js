// sneat-firebase-auth-proxy — reverse-proxies Firebase Auth's reserved `/__/*`
// paths (`/__/auth/handler`, `/__/auth/iframe`, `/__/firebase/init.json`, …) to
// the project's Firebase Hosting origin.
//
// Why: a Cloudflare-Worker-served app (e.g. sneat.app, whose apex is a zone
// Worker Route → the `sneat-app` landing+app worker) can keep a branded
// `authDomain` like `sneat.app` only if Firebase still serves the real sign-in
// handler under `/__/`. Mounting this proxy on a MORE SPECIFIC zone route
// (`<domain>/__/*`) than the app worker's `/*` sends just those reserved paths
// to Firebase, natively, without the app worker having to proxy them itself.
//
// Mirrors the `rsvp-express-firebase-auth-proxy` worker. Reusable across sneat
// domains — they all share the `sneat-eur3-1` Firebase project. Add a new
// `{ pattern: "<domain>/__/*", zone_name: "<zone>" }` entry to wrangler.jsonc to
// cover another domain.
const FIREBASE_AUTH_HOST = 'sneat-eur3-1.firebaseapp.com';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.hostname = FIREBASE_AUTH_HOST;
    url.port = '';
    const headers = new Headers(request.headers);
    headers.delete('host'); // let fetch set Host from the upstream URL
    const init = { method: request.method, headers, redirect: 'manual' };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }
    return fetch(url.toString(), init);
  },
};
