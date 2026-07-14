# togethered.app — public website

The public marketing site for **ToGethered**, the ambient-occasion channel of the
Eventius family: recurring informal gatherings — pickup sports, outdoor sessions,
hobby communities and casual get-togethers.

Canonical marketing assets (defined by the spec, not by this repo — see
`backstage/spec/ideas/togethered.md`):

- **Headline:** Making it effortless to get together.
- **Tagline:** Less coordination. More together.
- **CTA:** Get ToGethered

> **Positioning guard-rail:** ToGethered is **not** a generic event planner, and no
> copy on this site may imply that it is. Formal planning is an escalation path
> (GameBoard.live → RSVP.express → Eventius), never the default frame.

## Stack

Astro 7, static output, plain CSS, deployed to Cloudflare Workers as static
assets. No UI framework and no Tailwind — consistent with the other Sneat sites.

```sh
pnpm install
pnpm dev       # local dev server
pnpm build     # astro check && astro build
pnpm preview   # serve dist/
pnpm deploy    # build + wrangler deploy
```

## Where the content lives

Almost all copy is data, not markup:

| File | Holds |
|---|---|
| `src/config.ts` | Canonical headline, tagline, CTA, bot URL, GA4 id |
| `src/data/activities.ts` | The five **categories** (hero selector) and every **activity** (SEO pages) |
| `src/data/ecosystem.ts` | GameBoard.live / RSVP.express / Eventius handoff copy |
| `src/data/moments.ts` | ToGethered Moments concept examples |
| `src/data/site.ts` | Nav and footer |

### Adding a category

Add an entry to `categories` in `src/data/activities.ts` and drop three
photographs at `src/assets/photos/<slug>-{1,2,3}.jpg`. The hero selector, the
Moments rotation and `/activities/` all pick it up. No component changes.

### Adding an activity (a new SEO page)

Add an entry to `activities` with a `category` that exists. `/activities/<slug>/`
is generated from it, reusing the category's photography and handoffs. This list
is designed to grow long.

## Design language

Deliberately its own — not a restyle of any other Sneat property.

- **Photography leads.** People are the hero; the app is scaffolding. No app UI in
  the hero. Screenshots (when they exist) belong far down the page.
- **Warm paper, deep pine, golden hour.** `--canvas` / `--pine` / `--gold` in
  `src/styles/global.css`, which is the single source of design tokens.
- **Fraunces** (display) + **Figtree** (body), self-hosted via Fontsource.
- Moments are keepsakes, so they are rendered as tilted, taped scrapbook cards
  rather than as feed rows.

## Honesty rules (please keep these)

The product is early, and the site says so. Two rules exist to stop it drifting:

1. **No fake UI.** Where a screenshot would go, use the `.sketch` placeholder,
   which is visibly schematic and labelled *"Illustration · not a screenshot"*.
   Never mock a UI that could be mistaken for a shipping product.
2. **No invented social proof.** Moments has no real contributions yet, so the
   examples carry no names, no avatars and no testimonial voice, and the section
   states out loud that they are illustrations.

## Photography

15 photographs, 3 per category, all free-for-commercial-use from Unsplash/Pexels.
Sources, photographers and licences: [`PHOTO_CREDITS.md`](./PHOTO_CREDITS.md).
They are imported from `src/assets/` (not `public/`) so Astro emits responsive
WebP — the hero drops from ~410kB to ~39kB at mobile widths.

## Deployment

CI deploys production from `main` via `.github/workflows/deploy-togethered.yml`
(reusable `sneat-co/cicd` workflow) to the `togethered-app` worker.

**This branch (`togethered-opus`) is an alternative design.** Its `wrangler.jsonc`
names the worker `togethered-opus` and declares no custom domain, so it publishes
only to `togethered-opus.<subdomain>.workers.dev` and cannot take over the live
site.
