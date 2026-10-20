# sneat-api-proxy (Cloudflare Worker)

Fronts **`https://api.sneat.cloud`**, **`https://auth.sneat.co`**,
**`https://oauth.sneat.co`** and **`https://wb-github-app.sneat.dev`**, then
reverse-proxies requests to the
**Cloud Run** service `sneat-app` (`sneat-app-354fvnqbaa-ew.a.run.app`,
europe-west1, Belgium), which runs the current `sneat-go` backend.

`api.sneat.cloud` is on its own Cloudflare zone (`sneat.cloud`) so the API's
traffic analytics / WAF / rate-limit rules are fully decoupled from the landings
on `sneat.co`. (A transitional `api.sneat.co` route existed during the cutover
and was retired once all apps shipped on `.cloud`.)

## Why this exists

The apps' API base URL (`DefaultSneatAppApiBaseUrl` in `@sneat/api`) points at
the API domain. That host must reach Cloud Run — but:

- **Cloud Run routes by `Host` header**, and a plain Cloudflare proxied CNAME
  forwards the visitor's Host, which Cloud Run doesn't recognize → `404`.
- Cloudflare's **Origin-Rule Host-header override is Enterprise-only**.
- Cloud Run **domain mappings were not available in europe-west3** (`501
  UNIMPLEMENTED`), where `sneat-app` used to run; `sneat-app` now runs in
  europe-west1, which supports them, but this Worker stays for now.

So this Worker rewrites the `Host` in JS: it reconstructs the request against the
run.app URL, which makes the runtime send `Host: sneat-app-354fvnqbaa-ew.a.run.app`.
Method, path, query, headers (Authorization / Bearer, Content-Type, Origin) and
body pass through untouched; the backend's CORS headers flow straight back.
Cloudflare Universal SSL serves and auto-renews the edge cert on each zone. The
Workbench and OAuth routes remove any caller-supplied origin credential and
replace it with their dedicated Worker secret binding. Sneat Go compares each
value in constant time, so a direct request to the public Cloud Run URL cannot
authorize itself by forging `X-Forwarded-Host`.

`api.sneat.*` replaced `api.sneat.ws`, which fronted a **stale App Engine**
deploy (its Cloud Build couldn't fetch a private module, so it silently served an
old binary missing the `schoolus` extension and everything since the `requoter`
module).

## OAuth hosts (auth.sneat.co / oauth.sneat.co split)

The Sneat OAuth server is moving from `auth.sneat.co` to `oauth.sneat.co`
(sneat-specs ADR 0007). `auth.sneat.co` stays the Firebase `authDomain` and
moves to Firebase Hosting ([`../auth-sneat-co-hosting`](../auth-sneat-co-hosting/README.md)).
Until that DNS flip, both hosts are OAuth hosts here: requests get
`SNEAT_OAUTH_ORIGIN_SECRET` and `X-Forwarded-Host`, and the Worker answers 503
without the secret. Only `auth.sneat.co` keeps the Firebase branches
(`/__/auth/*` to `sneat-eur3-1.firebaseapp.com`, and `/__/firebase/init.json`
answered from `/oauth/firebase-config`). The order of steps, checks, rollback
and the 2026-11-10 deadline are in [`CUTOVER-OAUTH-HOST.md`](CUTOVER-OAUTH-HOST.md).

## Product path routes

`worker.js` has a route table for the products that are leaving `sneat-go` for
their own Cloud Run services (plan `product-cloud-runtimes`). A route is active
**only when its origin variable is set** in `wrangler.jsonc` `vars`; everything
else, and every route whose variable is unset, goes to `sneat-app` as before.

| Paths (whole segments) | Origin variable |
|---|---|
| `/v0/datatug/*`, `/bot/datatug/*`, `/admin/bot/datatug/*` | `DATATUG_CLOUD_ORIGIN` |
| `/v0/api4chess/*`, `/bot/games/*`, `/admin/bot/games/*` | `GAMES_CLOUD_ORIGIN` |

Routed requests keep the same Host rewrite and `X-Forwarded-Host`. They get no
origin secret (those belong to `sneat-app`). Routes apply on the API host only:
`auth.sneat.co`, `oauth.sneat.co` and `wb-github-app.sneat.dev` always keep their
existing targets. `wrangler.jsonc` sets `DATATUG_CLOUD_ORIGIN` (the DataTug
cutover, plan Task 28) and leaves `GAMES_CLOUD_ORIGIN` unset until the games
cutover. A blank value counts as unset. Set vars only in `wrangler.jsonc`, never
in the Cloudflare dashboard (the next deploy would overwrite them); to roll a
route back, revert the PR that set its variable.

## DNS (prerequisite, managed manually)

For each API domain, a **proxied (orange-cloud) CNAME** → `sneat-app-354fvnqbaa-ew.a.run.app`
must exist on that zone. The route intercepts before the CNAME origin is used, so
the CNAME target only needs to keep the hostname proxied through Cloudflare.

## Deploy

```sh
cd infra/sneat-api-proxy
npx wrangler deploy   # manual fallback; merges to main deploy automatically
```

Before the first Workbench deployment, set the shared origin credential without
putting it in source or Wrangler configuration:

```sh
npx wrangler secret put WORKBENCH_ORIGIN_SECRET
```

The OAuth route similarly requires `SNEAT_OAUTH_ORIGIN_SECRET`, with the same
base64 value configured in the `sneat-go` GitHub repository so its Cloud Run
deployment binds the matching secret:

```sh
npx wrangler secret put SNEAT_OAUTH_ORIGIN_SECRET
```

Attaches via **routes** (`api.sneat.cloud/*` on `sneat.cloud`,
`auth.sneat.co/*` and `oauth.sneat.co/*` on `sneat.co`, and
`wb-github-app.sneat.dev/*` on `sneat.dev`) rather than custom domains. Each
hostname still needs its proxied DNS record; for `oauth.sneat.co` that is an
originless `AAAA 100::` record (runbook step 3).

## Caveat

Plain REST passthrough — no explicit WebSocket-upgrade handling. Fine today:
`sneat-go` is a REST API and the frontend reads Firestore directly. If a
streaming/WS endpoint is ever added, this Worker needs updating.
