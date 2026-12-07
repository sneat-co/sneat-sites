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

## Origin secrets (why this Worker adds them)

The Cloud Run service behind this Worker also has a public `*.run.app` URL that
anyone can call directly, with any headers they like. An origin secret is how a
request proves to `sneat-go` that it came through this Worker. The Worker
**always deletes** a caller-supplied copy of each header below, then sets it from
its own secret binding only for the route that owns it. `sneat-go` compares each
value in constant time.

| Header | Worker secret | Sent for | Without the binding |
|---|---|---|---|
| `X-Workbench-Origin-Secret` | `WORKBENCH_ORIGIN_SECRET` | `wb-github-app.sneat.dev` | `503` |
| `X-Cockpit-Origin-Secret` | `COCKPIT_ORIGIN_SECRET` | `api.sneat.cloud/v0/cockpit/*` | `503` |
| `X-Sneat-OAuth-Origin-Secret` | `SNEAT_OAUTH_ORIGIN_SECRET` | `auth.sneat.co`, `oauth.sneat.co` (not `/__/auth/*`) | `503` |
| `X-Sneat-CM-Origin-Secret` | `COMMITTEDME_CM_ORIGIN_SECRET` | `api.sneat.cloud` requests that go to `sneat-app` (except `/v0/cockpit/*`) | header not sent; request proxied as usual |

### CommittedMe: rate limiting anonymous visitors by their real IP

- This Worker rewrites `Host` so Cloud Run accepts the request. So Cloud Run sees
  the **Worker's** address, not the visitor's. The visitor's address is only in
  Cloudflare's `CF-Connecting-IP` header.
- The public `*.run.app` URL can be called directly with a forged
  `CF-Connecting-IP`. So `sneat-go` must trust that header only when the request
  proves it came through this Worker.
- CommittedMe's anonymous rate limiter (`sneat-go`
  `pkg/modules/commitius/committedme_cm_ratelimit.go`, `cmClientAddr`) trusts
  `CF-Connecting-IP` only when `X-Sneat-CM-Origin-Secret` equals the Cloud Run
  env var `COMMITTEDME_CM_ORIGIN_SECRET` (constant-time; at least 32
  characters). Without it, every anonymous visitor shares one budget per
  instance, so ordinary landing traffic would get `429`s.
- The secret goes **only** to `sneat-app` on `api.sneat.cloud` (excluding
  `/v0/cockpit/*`): never to the product origins (`DATATUG_CLOUD_ORIGIN`,
  `GAMES_CLOUD_ORIGIN` routes), the Firebase auth helper, the Workbench host or
  the OAuth hosts.
- It is optional, unlike the other two: with the binding unset the Worker just
  doesn't add the header. `sneat-go` also ignores it while CommittedMe is off.
- Alternatives considered: a Cloud Run domain mapping (a Google Preview feature,
  and awkward certificates behind the Cloudflare proxy) and a Google load
  balancer (about €18/month). The founder chose this Worker plus a secret on
  2026-11-08.

Set-up: the value must equal the `COMMITTEDME_CM_ORIGIN_SECRET` GitHub Actions
secret in `sneat-co/sneat-go`, whose Cloud Run deploy syncs it to Secret Manager
and binds it to `sneat-app`. Generate it once (for example
`openssl rand -base64 48`), then:

```sh
cd infra/sneat-api-proxy
npx wrangler secret put COMMITTEDME_CM_ORIGIN_SECRET   # paste the value; never commit it
gh secret set COMMITTEDME_CM_ORIGIN_SECRET --repo sneat-co/sneat-go
```

### Cockpit: set by the deploy, not by hand

`COCKPIT_ORIGIN_SECRET` is the one Worker secret the deploy workflow writes. It
copies the `COCKPIT_ORIGIN_SECRET` repository secret of `sneat-co/sneat-sites` to
the Worker after each deploy (`wrangler secret put`). The value must equal the
`COCKPIT_ORIGIN_SECRET` GitHub Actions secret in `sneat-co/sneat-go`. Rotate both
together, then redeploy both. It applies to `api.sneat.cloud/v0/cockpit/*`.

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
replace it with their dedicated Worker secret binding; the API host does the
same for CommittedMe (see [Origin secrets](#origin-secrets-why-this-worker-adds-them)). Sneat Go compares each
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

`COMMITTEDME_CM_ORIGIN_SECRET` is optional; its set-up is under
[Origin secrets](#origin-secrets-why-this-worker-adds-them).

Attaches via **routes** (`api.sneat.cloud/*` on `sneat.cloud`,
`auth.sneat.co/*` and `oauth.sneat.co/*` on `sneat.co`, and
`wb-github-app.sneat.dev/*` on `sneat.dev`) rather than custom domains. Each
hostname still needs its proxied DNS record; for `oauth.sneat.co` that is an
originless `AAAA 100::` record (runbook step 3).

## Caveat

Plain REST passthrough — no explicit WebSocket-upgrade handling. Fine today:
`sneat-go` is a REST API and the frontend reads Firestore directly. If a
streaming/WS endpoint is ever added, this Worker needs updating.
