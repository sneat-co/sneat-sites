// Generates branded OG/social images and an apple-touch-icon from the Sneat
// mark, using sharp (already a dependency). Re-run with: node scripts/generate-assets.mjs
import sharp from 'sharp';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const imgDir = resolve(here, '../public/assets/img');
const markPath = resolve(imgDir, 'sneat-mark.svg');
const markDataUri =
  'data:image/svg+xml;base64,' + Buffer.from(readFileSync(markPath)).toString('base64');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function ogSvg({ title, kicker }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7f9ff"/>
      <stop offset="1" stop-color="#eef0fb"/>
    </linearGradient>
    <radialGradient id="warm" cx="85%" cy="0%" r="70%">
      <stop offset="0" stop-color="#ff6b5c" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#ff6b5c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cool" cx="8%" cy="10%" r="70%">
      <stop offset="0" stop-color="#4361ee" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#4361ee" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#warm)"/>
  <rect width="1200" height="630" fill="url(#cool)"/>
  <g transform="translate(80,74)">
    <image href="${markDataUri}" x="0" y="0" width="70" height="70"/>
    <text x="86" y="48" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#1b1b26">sneat<tspan fill="#6f6f80">.family</tspan></text>
  </g>
  <text x="80" y="240" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="2" fill="#4361ee">${esc(kicker)}</text>
  <text x="80" y="330" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="66" font-weight="800" fill="#1b1b26">${esc(title[0])}</text>
  ${title[1] ? `<text x="80" y="410" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="66" font-weight="800" fill="#1b1b26">${esc(title[1])}</text>` : ''}
  <text x="80" y="540" font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" font-size="28" fill="#4c4c5c">Calendars · activities · contacts · reminders · documents — connected.</text>
  <rect x="80" y="562" width="1040" height="4" rx="2" fill="#4361ee" opacity="0.15"/>
</svg>`;
}

async function png(svg, out, w, h) {
  await sharp(Buffer.from(svg)).resize(w, h).png().toFile(resolve(imgDir, out));
  console.log('wrote', out);
}

function iconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <rect width="180" height="180" rx="40" fill="#ffffff"/>
  <rect width="180" height="180" rx="40" fill="#4361ee" opacity="0.06"/>
  <image href="${markDataUri}" x="26" y="26" width="128" height="128"/>
</svg>`;
}

await png(ogSvg({ kicker: 'ONE CONNECTED PLACE', title: ['One connected place', 'for your family life.'] }), 'og-home.png', 1200, 630);
await png(ogSvg({ kicker: 'SNEAT.FAMILY', title: ['One connected place', 'for your family life.'] }), 'og-default.png', 1200, 630);
await png(iconSvg(), 'apple-touch-icon.png', 180, 180);
console.log('done');
