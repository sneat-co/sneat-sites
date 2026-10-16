// sneat-api-proxy — fronts api.sneat.co and reverse-proxies every request to the
// Cloud Run service `sneat-app` (europe-west3). Cloud Run routes by Host header,
// and Cloudflare's Origin-Rule Host override is Enterprise-only, so we rewrite
// Host here in JS instead: reconstructing the Request against the run.app URL
// makes the runtime send `Host: sneat-app-354fvnqbaa-ey.a.run.app`, which is the
// hostname Cloud Run recognizes. Method, path, query, headers (Authorization /
// Bearer, Content-Type, Origin) and body are preserved untouched; CORS headers
// the backend sets flow straight back. This exists because the legacy GAE deploy
// behind api.sneat.ws served a stale binary — Cloud Run is the current backend.
const ORIGIN = 'https://sneat-app-354fvnqbaa-ey.a.run.app';
const FIREBASE_AUTH_ORIGIN = 'https://sneat-eur3-1.firebaseapp.com';
const WORKBENCH_HOST = 'wb-github-app.sneat.dev';
const WORKBENCH_ORIGIN_HEADER = 'X-Workbench-Origin-Secret';
// auth.sneat.co is the Firebase authDomain. Until it moves to Firebase Hosting
// (sneat-specs ADR 0007) it also carries the OAuth server, beside its new host
// oauth.sneat.co. Both OAuth hosts get the origin secret; only the Firebase
// auth host gets the /__/auth and init.json branches.
const FIREBASE_AUTH_HOST = 'auth.sneat.co';
const OAUTH_HOSTS = new Set([FIREBASE_AUTH_HOST, 'oauth.sneat.co']);
const OAUTH_ORIGIN_HEADER = 'X-Sneat-OAuth-Origin-Secret';
const FIREBASE_INIT_PATH = '/__/firebase/init.json';
const OAUTH_FIREBASE_CONFIG_PATH = '/oauth/firebase-config';

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const isFirebaseAuthHelper = url.hostname === FIREBASE_AUTH_HOST && url.pathname.startsWith('/__/auth/');
		const targetOrigin = isFirebaseAuthHelper ? FIREBASE_AUTH_ORIGIN : ORIGIN;
		// The Firebase auth handler loads /__/firebase/init.json from its own
		// origin; without it signInWithPopup fails with auth/internal-error.
		// firebaseapp.com has no Hosting site to serve it, so answer from the
		// backend's /oauth/firebase-config (same config, authDomain auth.sneat.co).
		const isFirebaseInit = url.hostname === FIREBASE_AUTH_HOST && url.pathname === FIREBASE_INIT_PATH;
		const targetPath = isFirebaseInit ? OAUTH_FIREBASE_CONFIG_PATH : url.pathname;
		const target = targetOrigin + targetPath + (isFirebaseInit ? '' : url.search);
		// new Request(target, request) copies method/headers/body and sets the
		// Host from `target` (the run.app host). redirect:manual passes 3xx through.
		const proxied = new Request(target, request);
		// We rewrote Host to the run.app origin, which loses the public hostname the
		// caller actually reached (api.sneat.cloud). Preserve it in X-Forwarded-Host
		// so the backend can build public-facing URLs (e.g. the Telegram webhook URL
		// in /bot/tg/set-webhook) that point at api.sneat.cloud, not the run.app host.
		if (!isFirebaseAuthHelper) {
			proxied.headers.set('X-Forwarded-Host', url.host);
		}
		// Never forward a caller-supplied origin credential. The dedicated Workbench
		// route authenticates this Worker to the public Cloud Run service with a
		// secret that exists only in the Worker and Cloud Run environments.
		proxied.headers.delete(WORKBENCH_ORIGIN_HEADER);
		proxied.headers.delete(OAUTH_ORIGIN_HEADER);
		if (isFirebaseAuthHelper) {
			return fetch(proxied, { redirect: 'manual' });
		}
		if (url.hostname === WORKBENCH_HOST) {
			if (!env?.WORKBENCH_ORIGIN_SECRET) {
				return new Response('Workbench origin is not configured', { status: 503 });
			}
			proxied.headers.set(WORKBENCH_ORIGIN_HEADER, env.WORKBENCH_ORIGIN_SECRET);
		}
		if (OAUTH_HOSTS.has(url.hostname)) {
			if (!env?.SNEAT_OAUTH_ORIGIN_SECRET) {
				return new Response('OAuth origin is not configured', { status: 503 });
			}
			proxied.headers.set(OAUTH_ORIGIN_HEADER, env.SNEAT_OAUTH_ORIGIN_SECRET);
		}
		return fetch(proxied, { redirect: 'manual' });
	},
};
