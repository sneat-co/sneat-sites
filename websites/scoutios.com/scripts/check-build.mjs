import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sneatSignInStyles } from '@sneat/auth-ui/web-component/browser';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = 'https://scoutios.com';
const failures = [];
const fail = (m) => failures.push(m);

for (const req of ['admin/admin.js', 'admin/auth.js', 'admin/sneat-sign-in.css', 'admin/admin.css', 'index.html', 'privacy/index.html', '404.html', 'styles.css', 'app.js', 'favicon.svg', 'logo.svg', 'logo-on-dark.svg', 'og-image.png', '_headers', 'robots.txt', 'sitemap.xml']) {
  if (!existsSync(join(dist, req))) fail(`missing dist/${req}`);
}

const fallbackCss = join(dist, 'admin/sneat-sign-in.css');
if (existsSync(fallbackCss) && readFileSync(fallbackCss, 'utf8') !== sneatSignInStyles) {
  fail('sign-in fallback stylesheet does not match @sneat/auth-ui');
}

const wrangler = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
if (!/"not_found_handling"\s*:\s*"404-page"/.test(wrangler)) fail('wrangler.jsonc must set 404-page');
if (!/"pattern"\s*:\s*"scoutios\.com"/.test(wrangler)) fail('wrangler.jsonc must target scoutios.com');

const descs = new Set();
for (const [rel, expectedCanon, expectNoindex] of [
  ['index.html', `${site}/`, false],
  ['admin/index.html', null, true],
  ['privacy/index.html', `${site}/privacy/`, false],
  ['404.html', null, true],
]) {
  const html = readFileSync(join(dist, rel), 'utf8');
  const d = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] || '';
  if (d.length < 120 || d.length > 160) fail(`${rel} meta description length ${d.length} (want 120-160)`);
  if (descs.has(d)) fail(`${rel} duplicate description`);
  descs.add(d);
  const c = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
  if (expectedCanon && c !== expectedCanon) fail(`${rel} canonical ${c} != ${expectedCanon}`);
  if (!expectedCanon && c) fail(`${rel} should not emit canonical on noindex page`);
  const hasNoindex = /<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/.test(html);
  if (hasNoindex !== expectNoindex) fail(`${rel} noindex mismatch`);
  const logo = rel === 'admin/index.html' ? 'logo.svg' : 'logo-on-dark.svg';
  if (!html.includes(`class="brand-logo" src="/${logo}"`) || !html.includes('aria-label="Scoutios home"')) {
    fail(`${rel} missing accessible Scoutios logo`);
  }
  if (!html.includes('href="/favicon.svg?v=binoculars" type="image/svg+xml" sizes="any"')) fail(`${rel} missing scalable favicon`);
  if (rel !== '404.html' && !html.includes('href="https://sneat.co/for-investors/intelligence/"')) {
    fail(`${rel} missing For Investors footer link`);
  }
}

const admin = readFileSync(join(dist, 'admin/index.html'), 'utf8');
if (!/<sneat-sign-in\b[^>]* stylesheet="\/admin\/sneat-sign-in\.css"/.test(admin)) {
  fail('admin sign-in must reference the same-origin fallback stylesheet');
}
const overview = admin.match(/<dl class="overview"[^>]*>([\s\S]*?)<\/dl>/)?.[1];
const measurements = Array.from((overview || '').matchAll(/<dt>([^<]*)<\/dt>/g), match => match[1]);
if (measurements.join() !== 'Configured sources') fail('admin overview must show the all-sources total');

const home = readFileSync(join(dist, 'index.html'), 'utf8');
if (!home.includes('href="/admin/"')) fail('homepage must link to the admin panel');
if (/scoutius/i.test(home)) fail('index.html must not contain legacy Scoutius spelling');

if (failures.length) {
  console.error(`scoutios.com check failed (${failures.length}):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log('scoutios.com build check ok');
