import assert from 'node:assert/strict';
import test from 'node:test';

import worker from './worker.js';

const origin = 'https://sneat-app-354fvnqbaa-ey.a.run.app';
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
