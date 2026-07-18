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

export default {
	async fetch(request) {
		const url = new URL(request.url);
		const target = ORIGIN + url.pathname + url.search;
		// new Request(target, request) copies method/headers/body and sets the
		// Host from `target` (the run.app host). redirect:manual passes 3xx through.
		const proxied = new Request(target, request);
		// We rewrote Host to the run.app origin, which loses the public hostname the
		// caller actually reached (api.sneat.cloud). Preserve it in X-Forwarded-Host
		// so the backend can build public-facing URLs (e.g. the Telegram webhook URL
		// in /bot/tg/set-webhook) that point at api.sneat.cloud, not the run.app host.
		proxied.headers.set('X-Forwarded-Host', url.host);
		return fetch(proxied, { redirect: 'manual' });
	},
};
