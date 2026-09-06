// sneat-firebase-auth-proxy — reverse-proxies Firebase Auth's reserved `/__/*`
// paths (`/__/auth/handler`, `/__/auth/iframe`, …) to the project's Firebase
// Hosting origin. Firebase Hosting itself no longer serves init.json for this
// project, so this Worker supplies that required public configuration locally.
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
const FIREBASE_INIT_PATH = '/__/firebase/init.json';

// Firebase Web API keys identify a project; they are intentionally public and
// are required by Firebase's own /__/firebase/init.json response. Keep this in
// sync with the shared sneat-eur3-1 web app registration.
const FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyCeQu1WC182yD0VHrRm4nHUxVf27fY-MLQ',
  projectId: 'sneat-eur3-1',
  appId: '1:588648831063:web:303af7e0c5f8a7b10d6b12',
  messagingSenderId: '588648831063',
  measurementId: 'G-TYBDTV738R',
};

function firebaseInitResponse(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {
      status: 405,
      headers: { Allow: 'GET, HEAD' },
    });
  }

  const authDomain = new URL(request.url).hostname;
  const body = request.method === 'HEAD'
    ? null
    : JSON.stringify({ ...FIREBASE_WEB_CONFIG, authDomain });
  return new Response(body, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === FIREBASE_INIT_PATH) {
      return firebaseInitResponse(request);
    }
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
