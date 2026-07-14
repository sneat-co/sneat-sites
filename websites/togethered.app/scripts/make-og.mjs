/**
 * Regenerate public/og.jpg from the /og-card/ page.
 *
 *   pnpm build
 *   npx http-server dist -p 4399 &
 *   node scripts/make-og.mjs http://127.0.0.1:4399
 *   pnpm build   # copies the new public/og.jpg into dist
 *
 * Rendering the card as a real page keeps the OG image on the same fonts and
 * design tokens as the site, so it cannot silently drift from the brand.
 *
 * JPEG, not PNG: the card is a photograph, and PNG costs ~840kB against ~70kB
 * for visually identical mozjpeg output.
 *
 * Requires playwright, which is intentionally NOT a dependency of this site —
 * this is a rare, manual, commit-the-output step. Install it ad hoc.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://127.0.0.1:4399';
const out = new URL('../public/og.jpg', import.meta.url).pathname;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
await page.goto(`${base}/og-card/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const png = await page.locator('#og-card').screenshot();
await browser.close();

const info = await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
console.log(`wrote ${out} — ${Math.round(info.size / 1024)}kB ${info.width}x${info.height}`);
