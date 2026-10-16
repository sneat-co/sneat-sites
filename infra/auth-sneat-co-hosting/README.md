# auth.sneat.co on Firebase Hosting

Minimal Firebase Hosting release for the default site `sneat-eur3-1` of project
`sneat-eur3-1`. `auth.sneat.co`, the Firebase `authDomain` of every Sneat app, is
already a custom domain of this site (certificate issued). After the DNS cutover,
Firebase Hosting serves its reserved sign-in URLs natively:

- `/__/auth/handler` and `/__/auth/iframe` (popup and redirect sign-in);
- `/__/firebase/init.json`, which the auth handler loads from its own origin.

Hosting serves `/__/firebase/init.json` only on a site that has a release. This
site has never had one, so today `https://sneat-eur3-1.web.app/` answers "Site
Not Found" and `init.json` is 404 (sneat-specs ADR 0007; verified 2026-10-16 in
`datatug-visual-showcase/18-auth-sneat-co-split-plan-2026-10-16.md`). Without
`init.json`, `signInWithPopup` fails with `auth/internal-error`. This directory
exists to create that release.

There are no rewrites or redirects. The Sneat OAuth server lives on
`oauth.sneat.co` behind the `sneat-api-proxy` Worker; `auth.sneat.co` does not
forward anything to Cloud Run (founder decision, 2026-10-16: "Move CLIs,
re-login").

| File | Purpose |
|------|---------|
| `firebase.json` | Hosting config for site `sneat-eur3-1`; serves `public/` |
| `.firebaserc` | Default project `sneat-eur3-1` |
| `public/index.html` | Placeholder page; the release must contain at least one file |
| `public/robots.txt` | Keeps the placeholder out of search indexes |

This is the one Firebase Hosting surface left in the fleet, an exception to
`rule:cloudflare-not-firebase-hosting`: Firebase's sign-in helper is native only
on Firebase Hosting. The exception still needs recording in
`sneat-co/backstage`.

## Deploy (manual, founder or ops)

Run it at step 6 of [the cutover runbook](../sneat-api-proxy/CUTOVER-OAUTH-HOST.md),
before the DNS flip. It does not touch DNS, so `auth.sneat.co` keeps resolving to
the Worker until the flip.

```sh
cd infra/auth-sneat-co-hosting
npx --yes firebase-tools@15 login            # if not signed in as an owner of sneat-eur3-1
npx --yes firebase-tools@15 deploy --only hosting:sneat-eur3-1 --project sneat-eur3-1 --non-interactive
```

Run it from this directory: the repository root has its own `firebase.json` for
other sites, and `firebase-tools` uses the nearest one.

Check:

```sh
curl -fsS https://sneat-eur3-1.web.app/__/firebase/init.json | grep '"authDomain"'
curl -fsS --resolve auth.sneat.co:443:199.36.158.100 https://auth.sneat.co/__/firebase/init.json | grep '"authDomain"'
curl -fsS -o /dev/null -w '%{http_code}\n' --resolve auth.sneat.co:443:199.36.158.100 https://auth.sneat.co/__/auth/handler
```

`199.36.158.100` is the Firebase Hosting address from the plan; confirm it first
with `dig +short sneat-eur3-1.web.app`.

Rollback: before the DNS flip nothing user-facing depends on this release, so
leaving it in place is safe. To return to an earlier release, use the Firebase
console (Hosting, site `sneat-eur3-1`, release history, "Roll back");
`firebase-tools` 15 has no rollback command. After the DNS flip, roll back by
reverting DNS (runbook step 8), not by touching this release.

### Why there is no CI workflow

The org deployer used by other repositories' Firebase deploys
(`deployer-to-gae@sneat-eur3-1.iam.gserviceaccount.com`, via WIF provider
`projects/588648831063/locations/global/workloadIdentityPools/github/providers/sneat-co`)
has `roles/firebasehosting.admin`, but its `roles/iam.workloadIdentityUser`
binding lists only `sneat-co/docus`, `eventius`, `listus`, `sneat-apps`,
`sneat-firebase` and `sneat-go`. It does not list `sneat-co/sneat-sites`
(read on 2026-10-16 with `gcloud iam service-accounts get-iam-policy`). So a
workflow here cannot deploy with existing credentials. Adding the binding is an
IAM change for the founder to decide, and `rule:cloudflare-not-firebase-hosting`
says not to chase WIF grants for Firebase deploys. The release is a one-off that
changes only if Firebase changes its reserved URLs, so a manual deploy is enough.
If a workflow is wanted later, the founder would run:

```sh
gcloud iam service-accounts add-iam-policy-binding \
  deployer-to-gae@sneat-eur3-1.iam.gserviceaccount.com --project sneat-eur3-1 \
  --role roles/iam.workloadIdentityUser \
  --member principalSet://iam.googleapis.com/projects/588648831063/locations/global/workloadIdentityPools/github/attribute.repository/sneat-co/sneat-sites
```
