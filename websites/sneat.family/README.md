# sneat.family

The public marketing home for the Sneat platform's family ecosystem.
**One connected place for your family life.** Marketing only — the application
lives on [sneat.app](https://sneat.app). See the strategy decision:
`sneat-specs/spec/decisions/0004-sneat-family-domain-and-positioning.md`.

## Stack
Astro (static) → Cloudflare Workers static assets, matching `websites/sneat.co`.

```bash
pnpm install
pnpm dev          # https://sneat-family.dev.localhost:4321
pnpm build        # -> dist/  (also emits sitemap)
pnpm deploy       # astro build && wrangler deploy
node scripts/generate-assets.mjs   # regenerate OG images + apple-touch-icon
```

Local development uses the trusted Workbench `*.dev.localhost` certificate at
`~/Library/Application Support/workbench/localhost-tls`. Generate and trust it
once with `trakhimenok/workbench/scripts/setup-localhost-tls`. Override the
certificate directory with `WORKBENCH_LOCALHOST_TLS_DIR` when needed.

Deploy is normally automatic: pushing to `main` under `websites/sneat.family/**`
runs `.github/workflows/deploy-sneat-family.yml` (shared `sneat-co/cicd`
cf-deploy). Worker: `sneat-family`. Apex `sneat.family` is a custom domain;
`www.sneat.family` 301s to the apex via a Cloudflare dynamic redirect rule.

## Content model (single sources of truth)
- `src/config.ts` — cross-domain URLs, CTA targets, GA id (null until a
  dedicated GA4 property exists).
- `src/data/capabilities.ts` — capabilities grouped by outcome, each with an
  honest `status` (`now` = in the beta / `early` / `soon`). **Public claims are
  driven by these statuses — update here to change what the site asserts.**
- `src/data/products.ts` — connected products (inclusion + status gated).
- `src/data/site.ts` — nav + footer.

## Redirect / canonical map
| From | To | Type | Status |
|------|----|------|--------|
| www.sneat.family/* | https://sneat.family/* | 301 | Live (CF redirect rule) |
| sneat.co home "Family" links | https://sneat.family | link | Done (pending sneat.co deploy) |
| sneat.co/about/origin-story/ | sneat.family/story/ | cross-domain canonical | **Recommended follow-up** (see decision 0004) |

## Analytics event taxonomy
CTAs carry `data-track` (fired via `window.sneatTrack` when GA is enabled):
`hero_create_account`, `hero_sign_in`, `nav_create_account`, `nav_sign_in`,
`cta_create_account`, `cta_sign_in`, `story_create_account`,
`pricing_create_account`. Extend by adding `data-track="<snake_case>"` (and an
optional `data-track-label`) to any link/button.

## Accessibility / SEO
SEO strategy, keyword map and roadmap: [`docs/seo-strategy.md`](docs/seo-strategy.md).
Shared BreadcrumbList/FAQPage JSON-LD builders: `src/data/seo.ts`.

WCAG 2.2 AA target (skip link, semantic landmarks, visible focus,
reduced-motion, alt text, keyboard nav). Per-page title/description/canonical,
OG/Twitter, JSON-LD (Organization + WebSite + SoftwareApplication + FAQPage),
sitemap, robots.txt, llms.txt, `_headers` (security + immutable asset caching),
hreflang (`en`/`x-default`) for future localisation.

## Known follow-ups
Dedicated GA4 property; confirm `hello@sneat.family` mailbox; legal review of
`/privacy/` + `/terms/` drafts (currently `noindex`); cross-domain canonical for
the origin story. See decision 0004 "Open Questions".

## Family Card MVP

`/card/` explains the physical Sneat.Family Card; `/card/1234/` is a deliberately
fictional active-card destination. The visible edition number and the demo route
identifier are presentation-only and never a credential. A production NFC/QR URL
must use a high-entropy, revocable public token resolved server-side; it must not
expose a person, family, or sequentially enumerable card record.

The current destination models a request-only connection: a scan reveals no
personal data, the recipient explicitly consents to a request, and the card owner
approves before either party shares anything. `/card/unactivated/` and
`/card/lost/` are static demo states that do not offer a connection.

Everything after the request UI is mocked. Production needs the Family Card
authority, token rotation/revocation, authenticated owner approval, a consent
audit log, rate limiting, and a real QR encoder. The recommended next step is to
implement that server-side card lifecycle and replace the static demo directory
with its opaque-token resolver.
