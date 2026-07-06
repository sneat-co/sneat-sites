# sneat-api-proxy (Cloudflare Worker)

Fronts **`https://api.sneat.cloud`** and reverse-proxies every request to the
**Cloud Run** service `sneat-app` (`sneat-app-354fvnqbaa-ey.a.run.app`,
europe-west3), which runs the current `sneat-go` backend.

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
- Cloud Run **domain mappings are not available in europe-west3** (`501
  UNIMPLEMENTED`), where `sneat-app` runs.

So this Worker rewrites the `Host` in JS: it reconstructs the request against the
run.app URL, which makes the runtime send `Host: sneat-app-354fvnqbaa-ey.a.run.app`.
Method, path, query, headers (Authorization / Bearer, Content-Type, Origin) and
body pass through untouched; the backend's CORS headers flow straight back.
Cloudflare Universal SSL serves and auto-renews the edge cert on each zone. The
worker code is host-agnostic — the same script serves every route.

`api.sneat.*` replaced `api.sneat.ws`, which fronted a **stale App Engine**
deploy (its Cloud Build couldn't fetch a private module, so it silently served an
old binary missing the `schoolus` extension and everything since the `requoter`
module).

## DNS (prerequisite, managed manually)

For each API domain, a **proxied (orange-cloud) CNAME** → `sneat-app-354fvnqbaa-ey.a.run.app`
must exist on that zone. The route intercepts before the CNAME origin is used, so
the CNAME target only needs to keep the hostname proxied through Cloudflare.

## Deploy

```sh
cd infra/sneat-api-proxy
npx wrangler deploy
```

Attaches via a **route** (`api.sneat.cloud/*` on `sneat.cloud`) rather than a
`custom_domain`, so it needs no `Zone:DNS:Edit` — the DNS record already exists.

## Caveat

Plain REST passthrough — no explicit WebSocket-upgrade handling. Fine today:
`sneat-go` is a REST API and the frontend reads Firestore directly. If a
streaming/WS endpoint is ever added, this Worker needs updating.
