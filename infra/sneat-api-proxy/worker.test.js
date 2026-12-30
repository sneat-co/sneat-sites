import assert from 'node:assert/strict';
import test from 'node:test';

import worker from './worker.js';

const origin = 'https://sneat-app-354fvnqbaa-ew.a.run.app';
const firebaseAuthOrigin = 'https://sneat-eur3-1.firebaseapp.com';

async function captureForwardedRequest(t, request, env = {}) {
	const originalFetch = globalThis.fetch;
	let forwarded;
	globalThis.fetch = async (received) => {
		forwarded = received;
		return new Response('ok');
	};
	t.after(() => {
		globalThis.fetch = originalFetch;
	});
	const response = await worker.fetch(request, env);
	return { response, forwarded };
}

test('preserves the public API route without forwarding a caller origin secret', async (t) => {
	const request = new Request('https://api.sneat.cloud/v0/health?full=1', {
		headers: {
			'X-Workbench-Origin-Secret': 'caller-value',
			'X-Sneat-OAuth-Origin-Secret': 'caller-value',
		},
	});
	const { response, forwarded } = await captureForwardedRequest(t, request);

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/v0/health?full=1`);
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'api.sneat.cloud');
	assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null);
	assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), null);
});

test('authenticates the shared OAuth route with only the Worker secret', async (t) => {
	const request = new Request('https://auth.sneat.co/oauth/firebase-config', {
		headers: { 'X-Sneat-OAuth-Origin-Secret': 'caller-value' },
	});
	const { response, forwarded } = await captureForwardedRequest(t, request, {
		SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
	});

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/oauth/firebase-config`);
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'auth.sneat.co');
	assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), 'worker-value');
});

const chatGPTReferrer = 'https://chatgpt.com/';
const chatGPTCallback = 'https://chatgpt.com/connector_platform_oauth_redirect';

function chatGPTAuthorizeRequest({
	base = 'https://auth.sneat.co',
	path = '/mcp/authorize',
	method = 'GET',
	client = 'sneat-chatgpt',
	callback = chatGPTCallback,
	additionalQuery = '',
	referer = chatGPTReferrer,
	headerOverrides = {},
} = {}) {
	const query = new URLSearchParams({
		response_type: 'code',
		client_id: client,
		redirect_uri: callback,
		state: 'synthetic-state + %',
		code_challenge: 'A'.repeat(43),
		code_challenge_method: 'S256',
		resource: 'https://mcp.sneat.app/mcp',
		scope: 'sneat:spaces:read offline_access',
	});
	const headers = new Headers({
		'Sec-Fetch-Mode': 'navigate',
		'Sec-Fetch-Dest': 'document',
		'Sec-Fetch-Site': 'cross-site',
		'X-Sneat-OAuth-Origin-Secret': 'caller-value',
		...headerOverrides,
	});
	if (referer !== null) {
		headers.set('Referer', referer);
	}
	return new Request(`${base}${path}?${query}${additionalQuery}`, { method, headers });
}

test('omits the ChatGPT referrer on the registered MCP consent navigation', async (t) => {
	for (const site of ['cross-site', 'none']) {
		await t.test(site, async (subtest) => {
			const request = chatGPTAuthorizeRequest({ headerOverrides: { 'Sec-Fetch-Site': site } });
			const { response, forwarded } = await captureForwardedRequest(subtest, request, {
				SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
			});

			assert.equal(response.status, 200);
			assert.equal(forwarded.method, 'GET');
			assert.equal(forwarded.url, `${origin}/mcp/authorize${new URL(request.url).search}`);
			assert.equal(forwarded.headers.get('Referer'), null);
			assert.equal(forwarded.headers.get('Origin'), null);
			assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'auth.sneat.co');
			assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), 'worker-value');
			assert.equal(request.headers.get('Referer'), chatGPTReferrer);
		});
	}
});

test('preserves the referrer and Origin outside the registered ChatGPT consent navigation', async (t) => {
	const cases = {
		'plain HTTP': { base: 'http://auth.sneat.co' },
		'OAuth sibling host': { base: 'https://oauth.sneat.co' },
		'auth subdomain': { base: 'https://sub.auth.sneat.co' },
		'nonstandard auth port': { base: 'https://auth.sneat.co:444' },
		'API host': { base: 'https://api.sneat.cloud' },
		'POST': { method: 'POST' },
		'HEAD': { method: 'HEAD' },
		'CORS preflight': { method: 'OPTIONS', headerOverrides: { Origin: 'https://chatgpt.com' } },
		'other OAuth route': { path: '/oauth/authorize' },
		'token route': { path: '/oauth/token', method: 'POST' },
		'authorize subpath': { path: '/mcp/authorize/child' },
		'explicit Origin': { headerOverrides: { Origin: 'https://chatgpt.com' } },
		'null Origin': { headerOverrides: { Origin: 'null' } },
		'empty Origin': { headerOverrides: { Origin: '' } },
		'cross-origin fetch': { headerOverrides: { 'Sec-Fetch-Mode': 'cors' } },
		'embedded navigation': { headerOverrides: { 'Sec-Fetch-Dest': 'iframe' } },
		'no fetch mode': { headerOverrides: { 'Sec-Fetch-Mode': '' } },
		'other client': { client: 'sneat-claude' },
		'duplicate client': { additionalQuery: '&client_id=other-client' },
		'other callback': { callback: 'https://chatgpt.com/another_callback' },
		'callback with query': { callback: `${chatGPTCallback}?unexpected=1` },
		'duplicate callback': { additionalQuery: '&redirect_uri=https%3A%2F%2Fexample.test' },
		'different referrer scheme': { referer: 'http://chatgpt.com/' },
		'referrer subdomain': { referer: 'https://sub.chatgpt.com/' },
		'referrer suffix': { referer: 'https://chatgpt.com.example.test/' },
		'no referrer': { referer: null },
	};

	for (const [name, options] of Object.entries(cases)) {
		await t.test(name, async (subtest) => {
			const request = chatGPTAuthorizeRequest(options);
			const { forwarded } = await captureForwardedRequest(subtest, request, {
				SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
			});

			assert.equal(forwarded.headers.get('Referer'), request.headers.get('Referer'));
			assert.equal(forwarded.headers.get('Origin'), request.headers.get('Origin'));
		});
	}
});

test('authenticates the oauth.sneat.co OAuth host with only the Worker secret', async (t) => {
	const request = new Request('https://oauth.sneat.co/oauth/token?x=1', {
		method: 'POST',
		headers: { 'X-Sneat-OAuth-Origin-Secret': 'caller-value', 'Content-Type': 'application/x-www-form-urlencoded' },
		body: 'grant_type=x',
	});
	const { response, forwarded } = await captureForwardedRequest(t, request, {
		SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
	});

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/oauth/token?x=1`);
	assert.equal(forwarded.method, 'POST');
	assert.equal(await forwarded.text(), 'grant_type=x');
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'oauth.sneat.co');
	assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), 'worker-value');
});

test('fails closed on oauth.sneat.co when the OAuth Worker secret is absent', async () => {
	let fetched = false;
	const originalFetch = globalThis.fetch;
	globalThis.fetch = async () => {
		fetched = true;
		return new Response('unexpected');
	};
	try {
		const response = await worker.fetch(new Request('https://oauth.sneat.co/device'), {});
		assert.equal(response.status, 503);
		assert.equal(fetched, false);
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test('keeps Firebase helper branches off oauth.sneat.co', async (t) => {
	for (const path of ['/__/auth/handler?apiKey=public', '/__/firebase/init.json']) {
		const request = new Request(`https://oauth.sneat.co${path}`);
		const { forwarded } = await captureForwardedRequest(t, request, {
			SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
		});

		assert.equal(forwarded.url, `${origin}${path}`);
		assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'oauth.sneat.co');
	}
});

test('routes oauth.sneat.co in wrangler.jsonc beside auth.sneat.co', async () => {
	const { readFile } = await import('node:fs/promises');
	const config = await readFile(new URL('./wrangler.jsonc', import.meta.url), 'utf8');
	for (const pattern of ['auth.sneat.co/*', 'oauth.sneat.co/*']) {
		assert.match(config, new RegExp(`\\{ "pattern": "${pattern.replace(/[.*]/g, '\\$&')}", "zone_name": "sneat.co" \\}`));
	}
});

test('proxies Firebase auth helper paths without origin credentials', async (t) => {
	const request = new Request('https://auth.sneat.co/__/auth/handler?apiKey=public', {
		headers: {
			'X-Workbench-Origin-Secret': 'caller-value',
			'X-Sneat-OAuth-Origin-Secret': 'caller-value',
		},
	});
	const { response, forwarded } = await captureForwardedRequest(t, request);

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${firebaseAuthOrigin}/__/auth/handler?apiKey=public`);
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), null);
	assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null);
	assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), null);
});

test('serves Firebase init.json on the OAuth host from the backend firebase config', async (t) => {
	const request = new Request('https://auth.sneat.co/__/firebase/init.json?x=1', {
		headers: { 'X-Sneat-OAuth-Origin-Secret': 'caller-value' },
	});
	const { response, forwarded } = await captureForwardedRequest(t, request, {
		SNEAT_OAUTH_ORIGIN_SECRET: 'worker-value',
	});

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/oauth/firebase-config`);
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'auth.sneat.co');
	assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), 'worker-value');
});

test('leaves /__/firebase/init.json untouched on other hosts', async (t) => {
	const request = new Request('https://api.sneat.cloud/__/firebase/init.json');
	const { forwarded } = await captureForwardedRequest(t, request);

	assert.equal(forwarded.url, `${origin}/__/firebase/init.json`);
});

test('fails closed when the OAuth Worker secret is absent', async () => {
	let fetched = false;
	const originalFetch = globalThis.fetch;
	globalThis.fetch = async () => {
		fetched = true;
		return new Response('unexpected');
	};
	try {
		const response = await worker.fetch(new Request('https://auth.sneat.co/oauth/firebase-config'), {});
		assert.equal(response.status, 503);
		assert.equal(fetched, false);
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test('authenticates the Workbench route with only the Worker secret', async (t) => {
	const request = new Request('https://wb-github-app.sneat.dev/v0/workbench/dashboard', {
		headers: { 'X-Workbench-Origin-Secret': 'caller-value' },
	});
	const { response, forwarded } = await captureForwardedRequest(t, request, {
		WORKBENCH_ORIGIN_SECRET: 'worker-value',
	});

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/v0/workbench/dashboard`);
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'wb-github-app.sneat.dev');
	assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), 'worker-value');
});

test('fails closed when the Workbench Worker secret is absent', async () => {
	let fetched = false;
	const originalFetch = globalThis.fetch;
	globalThis.fetch = async () => {
		fetched = true;
		return new Response('unexpected');
	};
	try {
		const response = await worker.fetch(new Request('https://wb-github-app.sneat.dev/v0/workbench/dashboard'), {});
		assert.equal(response.status, 503);
		assert.equal(fetched, false);
	} finally {
		globalThis.fetch = originalFetch;
	}
});

test('authenticates the Cockpit route on api.sneat.cloud with only the Worker secret', async (t) => {
	const request = new Request('https://api.sneat.cloud/v0/cockpit/machines/self/snapshot', {
		method: 'PUT',
		headers: {
			'X-Cockpit-Origin-Secret': 'caller-value',
			'X-Sneat-CM-Origin-Secret': 'caller-cm',
			'Content-Encoding': 'gzip',
			Authorization: 'Bearer scc_x',
		},
		body: 'gz',
	});
	const { response, forwarded } = await captureForwardedRequest(t, request, {
		COCKPIT_ORIGIN_SECRET: 'worker-value',
		WORKBENCH_ORIGIN_SECRET: 'wb-value',
		COMMITTEDME_CM_ORIGIN_SECRET: 'cm-value',
	});

	assert.equal(response.status, 200);
	assert.equal(forwarded.url, `${origin}/v0/cockpit/machines/self/snapshot`);
	assert.equal(forwarded.method, 'PUT');
	assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'api.sneat.cloud');
	assert.equal(forwarded.headers.get('X-Cockpit-Origin-Secret'), 'worker-value');
	assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null);
	assert.equal(forwarded.headers.get('X-Sneat-CM-Origin-Secret'), null);
	assert.equal(forwarded.headers.get('Authorization'), 'Bearer scc_x');
});

test('never forwards a caller or Worker Cockpit origin secret on non-cockpit paths or other hosts', async (t) => {
	const urls = [
		'https://api.sneat.cloud/v0/health',
		'https://api.sneat.cloud/v0/cockpitfoo/x',
		'https://api.sneat.cloud/v0/datatug/projects',
		'https://cockpit.sneat.dev/v0/cockpit/connect/start',
		'https://oauth.sneat.co/v0/cockpit/connect/start',
		'https://wb-github-app.sneat.dev/v0/cockpit/connect/start',
	];
	const env = {
		COCKPIT_ORIGIN_SECRET: 'worker-value',
		DATATUG_CLOUD_ORIGIN: datatugOrigin,
		SNEAT_OAUTH_ORIGIN_SECRET: 'oauth-value',
		WORKBENCH_ORIGIN_SECRET: 'wb-value',
	};
	for (const url of urls) {
		const request = new Request(url, {
			method: 'POST',
			headers: { 'X-Cockpit-Origin-Secret': 'caller-value' },
		});
		const { response, forwarded } = await captureForwardedRequest(t, request, env);

		assert.equal(response.status, 200, url);
		assert.equal(forwarded.headers.get('X-Cockpit-Origin-Secret'), null, url);
	}
});

test('fails closed on api.sneat.cloud/v0/cockpit/* when the Cockpit Worker secret is absent', async () => {
	let fetched = false;
	const originalFetch = globalThis.fetch;
	globalThis.fetch = async () => {
		fetched = true;
		return new Response('unexpected');
	};
	try {
		const response = await worker.fetch(new Request('https://api.sneat.cloud/v0/cockpit/connect/start', { method: 'POST' }), {});
		assert.equal(response.status, 503);
		assert.equal(fetched, false);
	} finally {
		globalThis.fetch = originalFetch;
	}
});

// --- Product path routes (plan product-cloud-runtimes, Task 24) ---------------

const datatugOrigin = 'https://datatug-cloud-test.a.run.app';
const gamesOrigin = 'https://games-cloud-test.a.run.app';
const workerEnv = { WORKBENCH_ORIGIN_SECRET: 'wb-value', SNEAT_OAUTH_ORIGIN_SECRET: 'oauth-value' };

const datatugPaths = ['/v0/datatug/projects', '/bot/datatug/tg-webhook', '/admin/bot/datatug/set-webhook'];
const gamesPaths = ['/v0/api4chess/health', '/bot/games/tg-webhook', '/admin/bot/games/set-webhook'];
const productPaths = [...datatugPaths, ...gamesPaths];

test('with both origin variables unset, every host and path behaves as before', async (t) => {
	const unsetEnvs = {
		'no variables': { ...workerEnv },
		'no env at all': undefined,
		'blank variables': { ...workerEnv, DATATUG_CLOUD_ORIGIN: '', GAMES_CLOUD_ORIGIN: '   ' },
		'non-string variables': { ...workerEnv, DATATUG_CLOUD_ORIGIN: 42, GAMES_CLOUD_ORIGIN: null },
	};
	const paths = [...productPaths, '/v0/datatug', '/v0/health', '/oauth/token', '/v0/workbench/dashboard'];
	const hosts = {
		'api.sneat.cloud': { secretHeader: null },
		'auth.sneat.co': { secretHeader: ['X-Sneat-OAuth-Origin-Secret', 'oauth-value'] },
		'oauth.sneat.co': { secretHeader: ['X-Sneat-OAuth-Origin-Secret', 'oauth-value'] },
		'wb-github-app.sneat.dev': { secretHeader: ['X-Workbench-Origin-Secret', 'wb-value'] },
	};
	for (const [envName, env] of Object.entries(unsetEnvs)) {
		for (const [host, { secretHeader }] of Object.entries(hosts)) {
			for (const path of paths) {
				const label = `${envName} ${host}${path}`;
				const request = new Request(`https://${host}${path}?q=1`, { method: 'POST', body: 'payload' });
				// The workbench and OAuth hosts fail closed without their secret,
				// so they need workerEnv even in the "no env at all" case.
				const effective = env === undefined && secretHeader ? workerEnv : env;
				const { response, forwarded } = await captureForwardedRequest(t, request, effective);
				assert.equal(response.status, 200, label);
				assert.equal(forwarded.url, `${origin}${path}?q=1`, label);
				assert.equal(forwarded.method, 'POST', label);
				assert.equal(await forwarded.text(), 'payload', label);
				assert.equal(forwarded.headers.get('X-Forwarded-Host'), host, label);
				for (const header of ['X-Workbench-Origin-Secret', 'X-Sneat-OAuth-Origin-Secret']) {
					const expected = secretHeader && secretHeader[0] === header ? secretHeader[1] : null;
					assert.equal(forwarded.headers.get(header), expected, `${label} ${header}`);
				}
			}
		}
	}
});

test('with both origin variables unset, the Firebase auth helper and init.json still behave as before', async (t) => {
	const helper = await captureForwardedRequest(t, new Request('https://auth.sneat.co/__/auth/handler?x=1'), {});
	assert.equal(helper.forwarded.url, `${firebaseAuthOrigin}/__/auth/handler?x=1`);
	assert.equal(helper.forwarded.headers.get('X-Forwarded-Host'), null);
	const init = await captureForwardedRequest(t, new Request('https://auth.sneat.co/__/firebase/init.json'), workerEnv);
	assert.equal(init.forwarded.url, `${origin}/oauth/firebase-config`);
});

test('routes each datatug path to DATATUG_CLOUD_ORIGIN when it is set', async (t) => {
	for (const path of datatugPaths) {
		const request = new Request(`https://api.sneat.cloud${path}?x=1&y=2`, {
			method: 'POST',
			headers: {
				Authorization: 'Bearer abc',
				'Content-Type': 'application/json',
				'X-Workbench-Origin-Secret': 'caller-value',
				'X-Sneat-OAuth-Origin-Secret': 'caller-value',
			},
			body: '{"a":1}',
		});
		const { response, forwarded } = await captureForwardedRequest(t, request, {
			...workerEnv,
			DATATUG_CLOUD_ORIGIN: datatugOrigin,
		});

		assert.equal(response.status, 200, path);
		assert.equal(forwarded.url, `${datatugOrigin}${path}?x=1&y=2`, path);
		assert.equal(forwarded.method, 'POST', path);
		assert.equal(await forwarded.text(), '{"a":1}', path);
		assert.equal(forwarded.headers.get('Authorization'), 'Bearer abc', path);
		assert.equal(forwarded.headers.get('Content-Type'), 'application/json', path);
		assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'api.sneat.cloud', path);
		// The origin secrets belong to sneat-app only.
		assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null, path);
		assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), null, path);
	}
});

test('routes each games path to GAMES_CLOUD_ORIGIN when it is set', async (t) => {
	for (const path of gamesPaths) {
		const request = new Request(`https://api.sneat.cloud${path}?x=1`, {
			headers: { 'X-Workbench-Origin-Secret': 'caller-value', 'X-Sneat-OAuth-Origin-Secret': 'caller-value' },
		});
		const { response, forwarded } = await captureForwardedRequest(t, request, {
			...workerEnv,
			GAMES_CLOUD_ORIGIN: gamesOrigin,
		});

		assert.equal(response.status, 200, path);
		assert.equal(forwarded.url, `${gamesOrigin}${path}?x=1`, path);
		assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'api.sneat.cloud', path);
		assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null, path);
		assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), null, path);
	}
});

test('each route needs its own variable: the other origin being set changes nothing', async (t) => {
	for (const path of datatugPaths) {
		const { forwarded } = await captureForwardedRequest(t, new Request(`https://api.sneat.cloud${path}`), {
			GAMES_CLOUD_ORIGIN: gamesOrigin,
		});
		assert.equal(forwarded.url, `${origin}${path}`, path);
	}
	for (const path of gamesPaths) {
		const { forwarded } = await captureForwardedRequest(t, new Request(`https://api.sneat.cloud${path}`), {
			DATATUG_CLOUD_ORIGIN: datatugOrigin,
		});
		assert.equal(forwarded.url, `${origin}${path}`, path);
	}
});

test('sends everything else to the default origin even when both variables are set', async (t) => {
	const env = { ...workerEnv, DATATUG_CLOUD_ORIGIN: datatugOrigin, GAMES_CLOUD_ORIGIN: gamesOrigin };
	const paths = [
		'/v0/health',
		'/v0/datatug', // the route is the '/v0/datatug/*' subtree
		'/v0/datatugfoo/x', // whole path segments only
		'/bot/tg/webhook',
		'/bot/gamesfoo/x',
		'/v0/api4chessfoo',
		'/admin/bot/tg/x',
		'/datatug/v0/datatug/x', // prefixes anchor at the start of the path
		'/',
	];
	for (const path of paths) {
		const { response, forwarded } = await captureForwardedRequest(t, new Request(`https://api.sneat.cloud${path}`), env);
		assert.equal(response.status, 200, path);
		assert.equal(forwarded.url, `${origin}${path}`, path);
	}
});

test('trims a configured origin and treats a blank one as unset', async (t) => {
	const trimmed = await captureForwardedRequest(t, new Request('https://api.sneat.cloud/v0/datatug/x'), {
		DATATUG_CLOUD_ORIGIN: `  ${datatugOrigin}//  `,
	});
	assert.equal(trimmed.forwarded.url, `${datatugOrigin}/v0/datatug/x`);

	for (const blank of ['', '   ', '/', undefined, null, 7]) {
		const { forwarded } = await captureForwardedRequest(t, new Request('https://api.sneat.cloud/bot/games/x'), {
			GAMES_CLOUD_ORIGIN: blank,
		});
		assert.equal(forwarded.url, `${origin}/bot/games/x`, String(blank));
	}
});

test('keeps the Workbench, OAuth and Firebase auth hosts on their own targets when product routes are set', async (t) => {
	const env = { ...workerEnv, DATATUG_CLOUD_ORIGIN: datatugOrigin, GAMES_CLOUD_ORIGIN: gamesOrigin };
	const secrets = {
		'wb-github-app.sneat.dev': ['X-Workbench-Origin-Secret', 'wb-value'],
		'auth.sneat.co': ['X-Sneat-OAuth-Origin-Secret', 'oauth-value'],
		'oauth.sneat.co': ['X-Sneat-OAuth-Origin-Secret', 'oauth-value'],
	};
	for (const [host, [header, value]] of Object.entries(secrets)) {
		for (const path of productPaths) {
			const { forwarded } = await captureForwardedRequest(t, new Request(`https://${host}${path}`), env);
			assert.equal(forwarded.url, `${origin}${path}`, `${host}${path}`);
			assert.equal(forwarded.headers.get('X-Forwarded-Host'), host, `${host}${path}`);
			assert.equal(forwarded.headers.get(header), value, `${host}${path}`);
		}
	}
	const helper = await captureForwardedRequest(t, new Request('https://auth.sneat.co/__/auth/handler'), env);
	assert.equal(helper.forwarded.url, `${firebaseAuthOrigin}/__/auth/handler`);
});

async function shippedWranglerConfig() {
	const { readFile } = await import('node:fs/promises');
	const config = await readFile(new URL('./wrangler.jsonc', import.meta.url), 'utf8');
	const uncommented = config
		.split('\n')
		.filter((line) => !line.trim().startsWith('//'))
		.join('\n');
	return JSON.parse(uncommented);
}

test('shipped wrangler.jsonc sets exactly one var, DATATUG_CLOUD_ORIGIN', async () => {
	const config = await shippedWranglerConfig();
	assert.deepEqual(config.vars, { DATATUG_CLOUD_ORIGIN: 'https://datatug-cloud-354fvnqbaa-ew.a.run.app' });
	assert.equal(config.vars.GAMES_CLOUD_ORIGIN, undefined);
});

test('with the shipped vars, only whole-segment DataTug paths go to datatug-cloud', async (t) => {
	const { vars } = await shippedWranglerConfig();
	const env = { ...workerEnv, ...vars };
	const datatugCloud = vars.DATATUG_CLOUD_ORIGIN;

	const routed = [
		'/v0/datatug/x',
		'/v0/datatug/x?a=1',
		'/bot/datatug/tg-webhook',
		'/admin/bot/datatug/set-webhook',
	];
	for (const path of routed) {
		const { forwarded } = await captureForwardedRequest(t, new Request(`https://api.sneat.cloud${path}`), env);
		assert.equal(forwarded.url, `${datatugCloud}${path}`, path);
		assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'api.sneat.cloud', path);
	}

	const toOrigin = [
		'/v0/datatugx',
		'/v0/datatug',
		'/v0//datatug/x',
		'//v0/datatug/x',
		'/v0/checkout/health',
		'/health-check',
		'/v0/health',
		'/bot/tg/hook',
		'/v0/api4chess/health',
		'/bot/games/tg-webhook',
		'/admin/bot/games/set-webhook',
	];
	for (const path of toOrigin) {
		const { forwarded } = await captureForwardedRequest(t, new Request(`https://api.sneat.cloud${path}`), env);
		assert.equal(forwarded.url, `${origin}${path}`, path);
	}
});

// --- CommittedMe origin secret (X-Sneat-CM-Origin-Secret) ---------------------

const cmHeader = 'X-Sneat-CM-Origin-Secret';
const cmEnv = {
	...workerEnv,
	COMMITTEDME_CM_ORIGIN_SECRET: 'cm-worker-value',
	DATATUG_CLOUD_ORIGIN: datatugOrigin,
	GAMES_CLOUD_ORIGIN: gamesOrigin,
};

test('adds the CommittedMe origin secret only for sneat-app on the API host', async (t) => {
	for (const path of ['/v0/health', '/v0/committedme/cm/goals', '/health-check', '/']) {
		const request = new Request(`https://api.sneat.cloud${path}`, { headers: { [cmHeader]: 'caller-value' } });
		const { response, forwarded } = await captureForwardedRequest(t, request, cmEnv);
		assert.equal(response.status, 200, path);
		assert.equal(forwarded.url, `${origin}${path}`, path);
		assert.equal(forwarded.headers.get(cmHeader), 'cm-worker-value', path);
		// The other origin secrets stay off the API host.
		assert.equal(forwarded.headers.get('X-Workbench-Origin-Secret'), null, path);
		assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), null, path);
	}
});

test('never sends the CommittedMe origin secret to product origins', async (t) => {
	for (const path of productPaths) {
		const request = new Request(`https://api.sneat.cloud${path}`, { headers: { [cmHeader]: 'caller-value' } });
		const { forwarded } = await captureForwardedRequest(t, request, cmEnv);
		assert.notEqual(new URL(forwarded.url).origin, origin, path);
		assert.equal(forwarded.headers.get(cmHeader), null, path);
	}
});

test('never sends the CommittedMe origin secret to the Workbench, OAuth or Firebase auth hosts', async (t) => {
	const requests = [
		'https://wb-github-app.sneat.dev/v0/workbench/dashboard',
		'https://auth.sneat.co/oauth/firebase-config',
		'https://auth.sneat.co/__/firebase/init.json',
		'https://auth.sneat.co/__/auth/handler?apiKey=public',
		'https://oauth.sneat.co/oauth/token',
		'https://oauth.sneat.co/v0/health',
	];
	for (const url of requests) {
		const request = new Request(url, { headers: { [cmHeader]: 'caller-value' } });
		const { response, forwarded } = await captureForwardedRequest(t, request, cmEnv);
		assert.equal(response.status, 200, url);
		assert.equal(forwarded.headers.get(cmHeader), null, url);
	}
});

test('strips a caller-supplied CommittedMe origin secret everywhere when the binding is unset', async (t) => {
	const requests = [
		'https://api.sneat.cloud/v0/health',
		'https://api.sneat.cloud/v0/datatug/projects',
		'https://api.sneat.cloud/bot/games/tg-webhook',
		'https://wb-github-app.sneat.dev/v0/workbench/dashboard',
		'https://auth.sneat.co/oauth/firebase-config',
		'https://auth.sneat.co/__/auth/handler',
		'https://oauth.sneat.co/oauth/token',
	];
	const productEnv = { ...workerEnv, DATATUG_CLOUD_ORIGIN: datatugOrigin, GAMES_CLOUD_ORIGIN: gamesOrigin };
	for (const env of [workerEnv, productEnv]) {
		for (const url of requests) {
			const request = new Request(url, { headers: { [cmHeader]: 'caller-value' } });
			const { forwarded } = await captureForwardedRequest(t, request, env);
			assert.equal(forwarded.headers.get(cmHeader), null, url);
		}
	}
});

test('without the CommittedMe binding the API host proxies normally with no header and no 503', async (t) => {
	for (const env of [{}, undefined, { COMMITTEDME_CM_ORIGIN_SECRET: '' }]) {
		const { response, forwarded } = await captureForwardedRequest(t, new Request('https://api.sneat.cloud/v0/health'), env);
		assert.equal(response.status, 200);
		assert.equal(forwarded.url, `${origin}/v0/health`);
		assert.equal(forwarded.headers.get(cmHeader), null);
	}
});

test('only forwards the MCP endpoint and protected resource discovery on the assistant host', async (t) => {
	const host = 'https://mcp.sneat.app';
	const env = { SNEAT_OAUTH_ORIGIN_SECRET: 'worker-only' };
	for (const [path, method] of [['/mcp', 'POST'], ['/.well-known/oauth-protected-resource', 'GET'], ['/.well-known/oauth-protected-resource/mcp', 'GET']]) {
		const { forwarded } = await captureForwardedRequest(t, new Request(host + path, { method, headers: { 'X-Sneat-OAuth-Origin-Secret': 'untrusted', 'X-Forwarded-Host': 'other.invalid' } }), env);
		assert.equal(forwarded.url, origin + path);
		assert.equal(forwarded.headers.get('X-Forwarded-Host'), 'mcp.sneat.app');
		assert.equal(forwarded.headers.get('X-Sneat-OAuth-Origin-Secret'), 'worker-only');
	}
	for (const path of ['/v0/spaces/my_spaces', '/mcp/token', '/__/auth/handler', '/mcp/']) {
		assert.equal((await worker.fetch(new Request(host + path), env)).status, 404);
	}
	assert.equal((await worker.fetch(new Request(host + '/mcp'), env)).status, 405);
	assert.equal((await worker.fetch(new Request(host + '/mcp', { method: 'POST' }), {})).status, 503);
});

test('MCP requires HTTPS, preserves the message and relays the OAuth challenge', async (t) => {
	const host = 'https://mcp.sneat.app';
	const env = { SNEAT_OAUTH_ORIGIN_SECRET: 'test-only' };
	const original = globalThis.fetch;
	t.after(() => { globalThis.fetch = original; });
	let calls = 0;
	globalThis.fetch = async (request) => {
		calls++;
		assert.equal(request.headers.get('Authorization'), 'Bearer fixture');
		assert.equal(await request.text(), '{"jsonrpc":"2.0"}');
		return new Response(null, { status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="test"' } });
	};
	const plain = await worker.fetch(new Request('http://mcp.sneat.app/mcp', { method: 'POST' }), env);
	assert.equal(plain.status, 400);
	const refused = await worker.fetch(new Request(host + '/.well-known/oauth-protected-resource/mcp', { method: 'POST' }), env);
	assert.equal(refused.status, 405);
	assert.equal(refused.headers.get('Allow'), 'GET');
	const result = await worker.fetch(new Request(host + '/mcp', {
		method: 'POST', headers: { Authorization: 'Bearer fixture' }, body: '{"jsonrpc":"2.0"}',
	}), env);
	assert.equal(result.status, 401);
	assert.equal(result.headers.get('WWW-Authenticate'), 'Bearer realm="test"');
	assert.equal(calls, 1);
});
