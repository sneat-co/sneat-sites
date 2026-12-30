// sneat-api-proxy — fronts api.sneat.co and reverse-proxies every request to the
// Cloud Run service `sneat-app` (europe-west1, Belgium). Cloud Run routes by Host header,
// and Cloudflare's Origin-Rule Host override is Enterprise-only, so we rewrite
// Host here in JS instead: reconstructing the Request against the run.app URL
// makes the runtime send `Host: sneat-app-354fvnqbaa-ew.a.run.app`, which is the
// hostname Cloud Run recognizes. Method, path, query, headers (Authorization /
// Bearer, Content-Type, Origin) and body pass through by default. CORS headers
// the backend sets flow straight back. This exists because the legacy GAE deploy
// behind api.sneat.ws served a stale binary — Cloud Run is the current backend.
const ORIGIN = 'https://sneat-app-354fvnqbaa-ew.a.run.app';
// The dedicated MCP host serves only HTTPS transport and discovery.
const MCP_HOST = 'mcp.sneat.app';
const MCP_METADATA = new Set(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']);
const API_HOST = 'api.sneat.cloud';
// CommittedMe's anonymous rate limiter in sneat-go keys a request by
// CF-Connecting-IP only when this header matches COMMITTEDME_CM_ORIGIN_SECRET.
// Cloud Run sees this Worker's address, not the visitor's, and the public
// run.app URL accepts a forged CF-Connecting-IP, so the secret proves the
// header was set by Cloudflare. See README "Origin secrets".
const CM_ORIGIN_HEADER = 'X-Sneat-CM-Origin-Secret';
const FIREBASE_AUTH_ORIGIN = 'https://sneat-eur3-1.firebaseapp.com';
const WORKBENCH_HOST = 'wb-github-app.sneat.dev';
const WORKBENCH_ORIGIN_HEADER = 'X-Workbench-Origin-Secret';
// Sneat Cockpit (sneat-dev/cockpit backend, the `cockpit` extension of sneat-app).
// wb daemons publish to api.sneat.cloud/v0/cockpit/*; it trusts CF-Connecting-IP
// only behind this secret.
const COCKPIT_ORIGIN_HEADER = 'X-Cockpit-Origin-Secret';
// auth.sneat.co is the Firebase authDomain. Until it moves to Firebase Hosting
// (sneat-specs ADR 0007) it also carries the OAuth server, beside its new host
// oauth.sneat.co. Both OAuth hosts get the origin secret; only the Firebase
// auth host gets the /__/auth and init.json branches.
const FIREBASE_AUTH_HOST = 'auth.sneat.co';
const OAUTH_HOSTS = new Set([FIREBASE_AUTH_HOST, 'oauth.sneat.co']);
const OAUTH_ORIGIN_HEADER = 'X-Sneat-OAuth-Origin-Secret';
const FIREBASE_INIT_PATH = '/__/firebase/init.json';
const OAUTH_FIREBASE_CONFIG_PATH = '/oauth/firebase-config';
// Match the public ChatGPT client registration in sneat-cli/mcpapp/oauth.go.
const CHATGPT_CLIENT_ID = 'sneat-chatgpt';
const CHATGPT_REFERRER = 'https://chatgpt.com/';
const CHATGPT_CALLBACK = 'https://chatgpt.com/connector_platform_oauth_redirect';
// Path routes to the product Cloud Run services that are leaving sneat-go
// (plan product-cloud-runtimes). Each route is active only when its origin
// variable is set in wrangler.jsonc `vars`; with the variable unset the paths
// fall through to ORIGIN, exactly as before. Prefixes match whole path
// segments ('/v0/datatug/...', never '/v0/datatugfoo').
const PRODUCT_ROUTES = [
	{ originVar: 'DATATUG_CLOUD_ORIGIN', prefixes: ['/v0/datatug/', '/bot/datatug/', '/admin/bot/datatug/'] },
	{ originVar: 'GAMES_CLOUD_ORIGIN', prefixes: ['/v0/api4chess/', '/bot/games/', '/admin/bot/games/'] },
];

// productOrigin returns the configured origin for a product path, or '' when no
// route matches or the matching route's variable is unset (or blank).
function productOrigin(pathname, env) {
	for (const route of PRODUCT_ROUTES) {
		if (!route.prefixes.some((prefix) => pathname.startsWith(prefix))) {
			continue;
		}
		const value = typeof env?.[route.originVar] === 'string' ? env[route.originVar].trim() : '';
		return value.replace(/\/+$/, '');
	}
	return '';
}

function isChatGPTConsentNavigation(url, request) {
	const { headers } = request;
	if (url.origin !== `https://${FIREBASE_AUTH_HOST}` || url.pathname !== '/mcp/authorize' || request.method !== 'GET' ||
		headers.has('Origin') || headers.get('Referer') !== CHATGPT_REFERRER ||
		headers.get('Sec-Fetch-Mode') !== 'navigate' || headers.get('Sec-Fetch-Dest') !== 'document') {
		return false;
	}
	const clients = url.searchParams.getAll('client_id');
	const callbacks = url.searchParams.getAll('redirect_uri');
	return clients.length === 1 && clients[0] === CHATGPT_CLIENT_ID &&
		callbacks.length === 1 && callbacks[0] === CHATGPT_CALLBACK;
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const isMCP = url.hostname === MCP_HOST;
		if (isMCP) {
			if (url.protocol !== 'https:') {
				return new Response('HTTPS required', { status: 400 });
			}
			const metadata = MCP_METADATA.has(url.pathname);
			if (!metadata && url.pathname !== '/mcp') {
				return new Response('Not found', { status: 404 });
			}
			const method = metadata ? 'GET' : 'POST';
			if (request.method !== method) {
				return new Response('Method not allowed', { status: 405, headers: { Allow: method } });
			}
		}
		const isFirebaseAuthHelper = url.hostname === FIREBASE_AUTH_HOST && url.pathname.startsWith('/__/auth/');
		// Product routes apply to the API host only. The Workbench, MCP and OAuth hosts
		// (and the Firebase auth helper) always stay on their existing targets.
		const isSpecialHost = isMCP || url.hostname === WORKBENCH_HOST || OAUTH_HOSTS.has(url.hostname);
		const productTarget = isSpecialHost ? '' : productOrigin(url.pathname, env);
		const targetOrigin = isFirebaseAuthHelper ? FIREBASE_AUTH_ORIGIN : productTarget || ORIGIN;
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
		proxied.headers.delete(COCKPIT_ORIGIN_HEADER);
		proxied.headers.delete(OAUTH_ORIGIN_HEADER);
		proxied.headers.delete(CM_ORIGIN_HEADER);
		if (isFirebaseAuthHelper) {
			return fetch(proxied, { redirect: 'manual' });
		}
		if (url.hostname === WORKBENCH_HOST) {
			if (!env?.WORKBENCH_ORIGIN_SECRET) {
				return new Response('Workbench origin is not configured', { status: 503 });
			}
			proxied.headers.set(WORKBENCH_ORIGIN_HEADER, env.WORKBENCH_ORIGIN_SECRET);
		}
		const isCockpitPath = url.hostname === API_HOST && targetOrigin === ORIGIN && url.pathname.startsWith('/v0/cockpit/');
		if (isCockpitPath) {
			if (!env?.COCKPIT_ORIGIN_SECRET) {
				return new Response('Cockpit origin is not configured', { status: 503 });
			}
			proxied.headers.set(COCKPIT_ORIGIN_HEADER, env.COCKPIT_ORIGIN_SECRET);
		}
		if (isMCP || OAUTH_HOSTS.has(url.hostname)) {
			if (!env?.SNEAT_OAUTH_ORIGIN_SECRET) {
				return new Response('OAuth origin is not configured', { status: 503 });
			}
			proxied.headers.set(OAUTH_ORIGIN_HEADER, env.SNEAT_OAUTH_ORIGIN_SECRET);
			// The shared backend treats Referer as Origin when Origin is absent.
			// Minimize it for this public consent navigation. The backend still
			// validates the OAuth request and requires sign-in and consent.
			if (isChatGPTConsentNavigation(url, request)) {
				proxied.headers.delete('Referer');
			}
		}
		// The CommittedMe origin secret goes only to sneat-app on the API host
		// (excluding Cockpit paths): never to a product origin, the Workbench or
		// OAuth hosts, or Firebase. It is optional: without the binding the header
		// is simply not sent, and sneat-go falls back to the forwarded peer address
		// for rate limiting.
		if (url.hostname === API_HOST && targetOrigin === ORIGIN && !isCockpitPath && env?.COMMITTEDME_CM_ORIGIN_SECRET) {
			proxied.headers.set(CM_ORIGIN_HEADER, env.COMMITTEDME_CM_ORIGIN_SECRET);
		}
		return fetch(proxied, { redirect: 'manual' });
	},
};
