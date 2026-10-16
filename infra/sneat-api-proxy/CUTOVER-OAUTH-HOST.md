# Cutover runbook: auth.sneat.co to Firebase Hosting, OAuth server to oauth.sneat.co

Decision: sneat-specs ADR 0007 (sneat-co/sneat-specs#24). Founder decisions,
2026-10-16: "I choose option 2"; host `oauth.sneat.co`; "Move CLIs, re-login".

| Host | After cutover | Served by |
|------|---------------|-----------|
| `auth.sneat.co` | Firebase sign-in only: `/__/auth/*`, `/__/firebase/init.json` | Firebase Hosting, site `sneat-eur3-1`, DNS-only CNAME |
| `oauth.sneat.co` | Sneat OAuth server: `/oauth/*`, `/device` | this Worker, then Cloud Run `sneat-app`, origin secret required |

There is no compatibility forwarding. Once `auth.sneat.co` points at Firebase
Hosting, CLI versions that still call `https://auth.sneat.co/oauth/*` stop
working; users upgrade and log in again once.

**Deadline: finish step 8 (DNS flip) before 2026-11-10.** The Hosting certificate
for `auth.sneat.co` is already issued (`CERT_ACTIVE`) and expires 2026-11-17.
Firebase can renew it only while DNS points at Hosting. If the flip happens
after it expires, Firebase must issue a new certificate first, which can take up
to 24 hours, and sign-in for every Sneat app fails over TLS until it does.

Every step below changes production and belongs to the founder or ops. Each
step's check must pass before the next step starts.

## Code this runbook relies on

| PR | Repository | What | Production effect when landed |
|----|------------|------|-------------------------------|
| PR-1 | sneat-co/sneat-core-modules#311 | `FirebaseWebConfig.OAuthHost`, separate from `AuthDomain` | none while the setting is unset |
| PR-2 | sneat-co/sneat-go#1265 | wires `OAuthHost` from `SNEAT_OAUTH_PUBLIC_ORIGIN`; optional repository variable | none while the variable is unset |
| PR-3 | sneat-co/sneat-sites (this runbook's PR) | Worker serves `oauth.sneat.co`; `infra/auth-sneat-co-hosting/` | adds a route that fires once the DNS record exists |

Merge order: PR-1, then tag; PR-2 bumped to that tag; PR-3 any time after.

## Steps

### 1. Land PR-1 and PR-2 (no behaviour change)

Land sneat-core-modules#311 and wait for its release tag. Bump sneat-go#1265 to
that tag, land it, and let `deploy-cloudrun.yml` deploy.

- Check: `sneat auth login` with the current CLI still completes through
  `auth.sneat.co`.
- Rollback: revert the sneat-go PR.

### 2. Firebase authorized domain

Firebase console, project `sneat-eur3-1`, Authentication, Settings, Authorized
domains: add `oauth.sneat.co`. Confirm `auth.sneat.co` is listed too.

The OAuth pages on `oauth.sneat.co` call `signInWithPopup` with
`authDomain: auth.sneat.co`; Firebase checks the opener origin against this list.

### 3. DNS record and Worker route for oauth.sneat.co

1. Cloudflare, zone `sneat.co`: add a **proxied** record `AAAA oauth.sneat.co 100::`
   (an originless record; the Worker route answers every request). The deploy
   token has no DNS:Edit, so this is a dashboard step.
2. Land PR-3. The `sneat-api-proxy` workflow deploys the Worker with the
   `oauth.sneat.co/*` route.

Check:

```sh
curl -sS -X POST https://oauth.sneat.co/oauth/device/code \
  -H 'Content-Type: application/x-www-form-urlencoded' -d client_id=sneat-cli
```

Before step 4 this returns the Go JSON error `"OAuth request host is not allowed"`:
the request reached Cloud Run through the Worker, and the server does not serve
`oauth.sneat.co` yet. Any Cloudflare error page means the route or record is wrong.

Rollback: delete the DNS record (the route then never fires).

### 4. Switch the OAuth server to oauth.sneat.co

```sh
gh variable set SNEAT_OAUTH_PUBLIC_ORIGIN -R sneat-co/sneat-go --body https://oauth.sneat.co
gh workflow run deploy-cloudrun.yml -R sneat-co/sneat-go --ref main
```

From this deploy the server answers on `oauth.sneat.co` and still on
`auth.sneat.co` (both only through the Worker with the origin secret). Device
links now point at `https://oauth.sneat.co/device`.

Check:

- The step-3 `curl` returns JSON with `"verification_uri":"https://oauth.sneat.co/device"`.
- `sneat auth login` with the current CLI prints an `oauth.sneat.co` link. On
  that page, Google sign-in (popup) completes, and the CLI receives its token.
- Same with `datatug auth login`.
- Same with Apple sign-in, if the page offers it.

Rollback: `gh variable delete SNEAT_OAUTH_PUBLIC_ORIGIN -R sneat-co/sneat-go`,
then rerun the deploy.

### 5. Release the CLIs on oauth.sneat.co

Release both CLIs with the OAuth issuer and endpoints on `https://oauth.sneat.co`:

- sneat-cli: `internal/deviceflow/deviceflow.go` `DefaultIssuer`, and the keyring
  identity in `cmd/sneat/main.go`.
- datatug-cli: `pkg/auth/device/command.go` `defaultIssuer`.
- strongo/deviceauth only if a base URL is hard-coded there.

Stored credentials are bound to the old issuer string, so every user logs in
again once. Announce it in the release notes.

Old CLI versions keep working until step 8, because `auth.sneat.co` still reaches
the Worker and the server until then. Step 8 is when they stop.

Check: the released `sneat auth login` and `datatug auth login` complete
end-to-end against `oauth.sneat.co`.

### 6. Deploy the Firebase Hosting release

Follow [`infra/auth-sneat-co-hosting/README.md`](../auth-sneat-co-hosting/README.md).
It creates the first release of site `sneat-eur3-1`, so Hosting serves
`/__/firebase/init.json`. It does not touch DNS.

Check:

- `https://sneat-eur3-1.web.app/__/firebase/init.json` returns 200 with `authDomain`.
- `curl --resolve auth.sneat.co:443:199.36.158.100 https://auth.sneat.co/__/firebase/init.json`
  returns 200.
- The same `--resolve` request to `/__/auth/handler` returns 200.

### 7. Browser preflight with /etc/hosts (before the DNS flip)

This test makes one machine see `auth.sneat.co` exactly as everyone will after
the flip.

1. Confirm the Hosting address: `dig +short sneat-eur3-1.web.app` (expected
   `199.36.158.100`).
2. Add `199.36.158.100 auth.sneat.co` to `/etc/hosts`, then flush the cache:
   `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`.
3. In Chrome, turn off Settings, Privacy and security, "Use secure DNS" for the
   test; DNS-over-HTTPS ignores `/etc/hosts`. Restart the browser.
4. In DevTools, confirm that `https://auth.sneat.co/__/auth/handler` has no
   `cf-ray` response header (it came from Hosting, not Cloudflare).
5. Sign out, then sign in on `https://sneat.app` and `https://datatug.app` with:
   - Google, popup;
   - Google, redirect;
   - Apple, popup;
   - Apple, redirect.
   Use each app's own popup and redirect flows; where an app offers only one,
   test that one.
6. Run `sneat auth login` with the step-5 release. On the `oauth.sneat.co`
   device page, sign in with Google; the popup now loads from Hosting.

If `auth/internal-error` or an API-key error appears: Hosting's `init.json` may
carry a different web API key than the apps use. Add `auth.sneat.co/*` to that
key's HTTP-referrer restrictions in the Google Cloud console, then repeat.

Remove the `/etc/hosts` line, flush the cache again, and restore secure DNS.

### 8. DNS flip (before 2026-11-10)

Cloudflare, zone `sneat.co`:

1. Record the current `auth.sneat.co` records (type, content, proxy status,
   TTL) for the rollback. A screenshot or export is enough.
2. Delete the proxied `auth.sneat.co` record(s).
3. Add `CNAME auth.sneat.co sneat-eur3-1.web.app`, **DNS only** (grey cloud).

The certificate is already issued, so nothing waits on issuance. Clients holding
the old answer keep reaching the Worker until their cache expires (about 300 s).

Check:

- Firebase console, Hosting, site `sneat-eur3-1`, custom domain `auth.sneat.co`:
  status connected (Hosting API `hostState: HOST_ACTIVE`).
- Repeat step 7.5 and 7.6 without the `/etc/hosts` line.
- An old CLI (before step 5) now fails to reach the OAuth server. This is
  expected.

Rollback: delete the CNAME and re-create the step-8.1 records as proxied. The
`auth.sneat.co/*` Worker route is still deployed, so sign-in and old CLIs work
again within minutes.

## Afterwards: cleanup PRs (not part of this change)

Start them once step 8 has been stable for a few days:

- **sneat-sites** (`infra/sneat-api-proxy`):
  - remove the `auth.sneat.co/*` route from `wrangler.jsonc`;
  - in `worker.js`, remove `FIREBASE_AUTH_HOST`, `FIREBASE_AUTH_ORIGIN`, the
    `/__/auth/*` branch, the `/__/firebase/init.json` branch, and `auth.sneat.co`
    from `OAUTH_HOSTS`; remove their tests;
  - in `.github/workflows/sneat-api-proxy.yml`, replace the
    `auth.sneat.co/__/firebase/init.json` smoke check with
    `https://oauth.sneat.co/oauth/firebase-config`;
  - update `README.md`.
- **sneat-core-modules**: serve the OAuth host only. Drop `AuthDomain` from
  `ServedHosts()` once the server no longer receives `auth.sneat.co` requests
  (Cloud Run logs).
- **sneat-go**: make `https://oauth.sneat.co` the default public origin, then
  delete the `SNEAT_OAUTH_PUBLIC_ORIGIN` repository variable.
- **sneat-ops**: `data/domains.json` entries for `auth.sneat.co` (Firebase
  Hosting) and `oauth.sneat.co` (Worker).
- **backstage**: record the `auth.sneat.co` exception to
  `rule:cloudflare-not-firebase-hosting`, citing ADR 0007.
