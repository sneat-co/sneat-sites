/**
 * Regenerate the Open Graph cards into public/og/*.jpg.
 *
 *   pnpm build
 *   npx http-server dist -p 4399 &
 *   node scripts/make-og.mjs http://127.0.0.1:4399
 *   pnpm build          # copies the new public/og/*.jpg into dist
 *   npx playwright install chromium   # first run only
 *
 * Rendering each card as a real page (/og-card/<slug>/) keeps it on the site's
 * own fonts and design tokens, so it cannot drift from the brand. Social
 * previewers never screenshot a page for you — they fetch og:image or show
 * nothing — and a shrunken homepage screenshot is unreadable at the ~360px a
 * Slack card actually renders, so these are designed for the size instead.
 *
 * JPEG, not PNG: these are photographs. ~70kB vs ~840kB, visually identical.
 *
 * Requires playwright + sharp. Playwright is intentionally NOT a dependency of
 * this site — this is a rare, manual, commit-the-output step. Install it ad hoc.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://127.0.0.1:4399';
const outDir = fileURLToPath(new URL('../public/og/', import.meta.url));
const distCards = fileURLToPath(new URL('../dist/og-card/', import.meta.url));

await mkdir(outDir, { recursive: true });

// The built routes are the source of truth for which cards exist — no second
// list to fall out of sync with src/data.
const slugs = (await readdir(distCards, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

if (slugs.length === 0) throw new Error('No /og-card/* routes in dist — run `pnpm build` first.');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

let total = 0;
for (const slug of slugs) {
  const url = `${base}/og-card/${slug}/`;
  const res = await page.goto(url, { waitUntil: 'networkidle' });
  if (!res || !res.ok()) throw new Error(`${url} -> ${res ? res.status() : 'no response'}`);
  await page.waitForTimeout(250);

  const png = await page.locator('#og-card').screenshot();
  const info = await sharp(png)
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(`${outDir}${slug}.jpg`);

  total += info.size;
  console.log(`  ${slug}.jpg — ${Math.round(info.size / 1024)}kB`);
}

await browser.close();
console.log(`\nwrote ${slugs.length} cards to public/og/ — ${Math.round(total / 1024)}kB total`);
