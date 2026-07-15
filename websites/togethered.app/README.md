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

All free-for-commercial-use from Unsplash/Pexels; sources, photographers and
licences in [`PHOTO_CREDITS.md`](./PHOTO_CREDITS.md).

- `src/assets/photos/<category>-{1,2,3}.jpg` — three per category: the hero, the
  `/activities/` card, and the activity pages.
- `src/assets/photos/moments/<activity>.jpg` — one per Moment, **named for its
  activity**. Moments used to borrow a photo from their category by array index,
  which put a football photo on the Hockey card; a name cannot drift out of order.
- `src/assets/photos/page-*.jpg` — interior page heroes.

Imported from `src/assets/` (not `public/`) so Astro emits responsive WebP — the
hero drops from ~410kB to ~39kB at mobile widths.

## Open Graph cards

Every page has its own card, so sharing `/activities/kitesurfing/` shows
kitesurfing rather than the homepage. Each is a real page (`/og-card/<slug>/`)
screenshotted to `public/og/<slug>.jpg`, so it uses the site's own fonts and
tokens and cannot drift from the brand.

```sh
pnpm og:generate     # rebuild public/og/ after adding an activity
```

Social previewers never screenshot a page for you — they fetch `og:image` or show
nothing, which is why these files must exist. `scripts/check-og.mjs` runs inside
`pnpm build` and fails if anything ships without its card; CI additionally
re-renders them into the artefact (best-effort — a Playwright hiccup must never
block a deploy), and `og-cards-togethered.yml` commits refreshed cards when their
source changes.

## Deployment

CI deploys production from `main` via `.github/workflows/deploy-togethered.yml`
(reusable `sneat-co/cicd` workflow) to the `togethered-app` worker, on any push
touching `websites/togethered.app/**`.

The previous design is archived on the **`design/sol-xhigh`** branch — restore it
by deploying that branch if this one ever needs to be walked back.

