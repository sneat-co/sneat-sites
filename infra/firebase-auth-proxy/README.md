# sneat-firebase-auth-proxy (Cloudflare Worker)

Reverse-proxies Firebase Auth's reserved `/__/*` paths to the project's Firebase
Hosting origin (`sneat-eur3-1.firebaseapp.com`), so a Cloudflare-Worker-served
app can keep a **branded `authDomain`** (e.g. `sneat.app`) while Firebase still
serves the real sign-in handler. Firebase Hosting no longer serves the
project's `/__/firebase/init.json`, so the Worker synthesizes that public
Firebase web-app configuration with the requesting domain as `authDomain`.

## Why this exists

On `sneat.app` the apex is a Cloudflare **zone Worker Route** → the `sneat-app`
landing+app worker (the app is root-mounted; Firebase provides only Auth +
Firestore, not hosting). Google OAuth redirect sign-in needs
`https://<authDomain>/__/auth/handler` to be served by Firebase. With
`authDomain: 'sneat.app'`, that path must reach Firebase — but the apex is served
by the app worker.

This worker is mounted on a **more specific** route than each app worker
(e.g. on `sneat.app`, `sneat.app/__/*` beats `sneat.app/*` → `sneat-app`).
Cloudflare matches the most specific route, so Firebase Auth's `/__/*` reach
Firebase natively and everything else stays with the app. This keeps every app
worker free of auth-proxy logic. The synthesized configuration response is
`application/json`, uses `Cache-Control: no-store`, and has `nosniff`; its
Firebase API key is a public project identifier, not a credential.

## One proxy for the whole ecosystem

Every sneat app shares the `sneat-eur3-1` Firebase project, and this worker
forwards **host-agnostically** — the upstream `Host` is always
`sneat-eur3-1.firebaseapp.com` regardless of which domain the request arrived
on (see `worker.js`; it deletes the incoming `Host` and lets `fetch` set it from
the upstream URL). We do **not** forward the original domain as `Host`: Firebase
Hosting routes by `Host`, and only the default `…firebaseapp.com` site serves
`/__/auth/*` — forwarding `Host: <branded-domain>` would fail to match a Hosting
site (those domains are on Cloudflare, not Firebase Hosting). Host-agnostic
forwarding is exactly what lets **one** worker serve **all** domains.

Only domains whose app does Firebase **redirect** sign-in with
`authDomain: <own-domain>` are enrolled — `<domain>/__/*` → this worker. The full
list is the `routes` array in `wrangler.jsonc` (the source of truth):

| Host | Why it is enrolled |
| --- | --- |
| `debtus.app` | redirect sign-in on its own domain |
| `noticeboard.cc` | redirect sign-in on its own domain |
| `prioritarius.com` | redirect sign-in on its own domain |
| `school-portal.app` | redirect sign-in on its own domain |
| `sneat.club` | redirect sign-in on its own domain |
| `splitus.app` | redirect sign-in on its own domain |
| `sneat.app` | popup-sign-in apps still load `sneat.app/__/auth/*`; remove once they move to `auth.sneat.co` |

Apps that sign in through `auth.sneat.co` (e.g. rsvp.express) or the default
`sneat-eur3-1.firebaseapp.com` need **no** route here. The former
"dormant-but-ready" enrollment of every sneat domain was dropped: an unused
route costs nothing, but the list must say which hosts really depend on it.

`www.*` redirect hosts are omitted (no auth happens there).

## Deploy

```sh
cd infra/firebase-auth-proxy
npx --yes wrangler@4 deploy
```

The route attaches to the existing proxied apex DNS record, so it needs only a
token with **Workers-Routes:Edit** (no `Zone:DNS:Edit`).

## Adding another domain

When a domain cuts over to a Cloudflare worker with a branded self-`authDomain`,
add ONE line to the `routes` array in `wrangler.jsonc` and redeploy:

```jsonc
{ "pattern": "another.app/__/*", "zone_name": "another.app" }
```

If the pattern is already assigned to another worker (an old per-domain proxy,
or an app worker handling `/__/auth/*` inline), wrangler refuses to steal it —
release the old route first, then redeploy:

```sh
# find the route id
curl -s "https://api.cloudflare.com/client/v4/zones/<zoneId>/workers/routes" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"
# release it
curl -s -X DELETE \
  "https://api.cloudflare.com/client/v4/zones/<zoneId>/workers/routes/<routeId>" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"
npx --yes wrangler@4 deploy
```

Requirements for a domain to use this proxy: (1) it's served by a Cloudflare
worker (apex/CNAME proxied through CF), and (2) its app uses the `sneat-eur3-1`
Firebase project. A domain that keeps the default `authDomain`
(`sneat-eur3-1.firebaseapp.com`) needs **no** route here — its `/__/auth/*` go
straight to Firebase already.

This is **step 5** of the domain cutover checklist, which lives in the
**`sneat-apps`** repo at `landings/CUTOVER.md`.
