import { hasScopedPolicy } from './check-policy.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sneatSignInStyles } from '@sneat/auth-ui/web-component/browser';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = 'https://painspotter.app';
const failures = [];
const fail = (m) => failures.push(m);

for (const req of ['index.html', 'privacy/index.html', '404.html', 'daily/index.html', 'daily/settings/index.html', 'daily/settings/auth.js', 'daily/settings/sneat-sign-in.css', 'daily/settings/settings.js', 'daily/settings/sources.js', 'daily/settings/settings.css', 'daily/settings/plan.js', 'daily/report.js', 'daily/topic.js', 'daily/settings/scan.js', 'daily/report.css', 'github/index.html', 'github/review.js', 'github/evidence.js', 'github/identity.js', 'github/references.js', 'github/review.css', 'styles.css', 'app.js', 'favicon.svg', 'og-image.png', '_headers', 'robots.txt', 'sitemap.xml']) {
  if (!existsSync(join(dist, req))) fail(`missing dist/${req}`);
}

const scoutios = ['github.d.ts', 'github.js', 'scoutios.d.ts', 'scoutios.js', 'thoughts.d.ts', 'thoughts.js'];
const scoutiosDir = join(dist, 'scoutios');
const sums = join(scoutiosDir, 'SHA256SUMS');
if (!existsSync(sums) || scoutios.some(file => !existsSync(join(scoutiosDir, file)))) {
  fail('missing verified Scoutios snapshot');
} else {
  const actual = scoutios.map(file => {
    const hash = createHash('sha256').update(readFileSync(join(scoutiosDir, file))).digest('hex');
    return hash + '  ' + file + '\n';
  }).join('');
  if (actual !== readFileSync(sums, 'utf8')) fail('Scoutios snapshot differs from SHA256SUMS');
}

const fallbackCss = join(dist, 'daily/settings/sneat-sign-in.css');
if (existsSync(fallbackCss) && readFileSync(fallbackCss, 'utf8') !== sneatSignInStyles) {
  fail('sign-in fallback stylesheet does not match @sneat/auth-ui');
}

const wrangler = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
if (!/"not_found_handling"\s*:\s*"404-page"/.test(wrangler)) fail('wrangler.jsonc must set 404-page');
if (!/"pattern"\s*:\s*"painspotter\.app"/.test(wrangler)) fail('wrangler.jsonc must target painspotter.app');

const descs = new Set();
for (const [rel, expectedCanon, expectNoindex] of [
  ['index.html', `${site}/`, false],
  ['github/index.html', `${site}/github/`, false],
  ['daily/index.html', `${site}/daily/`, false],
  ['privacy/index.html', `${site}/privacy/`, false],
  ['daily/settings/index.html', null, true],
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
  if (rel !== '404.html' && !html.includes('href="https://sneat.co/for-investors/intelligence/"')) {
    fail(`${rel} missing For Investors footer link`);
  }
}

const read = file => readFileSync(join(dist, file), 'utf8');
const home = read('index.html');
const hero = home.match(/<section class="hero"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
const nav = home.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? '';
const head = home.match(/<head>[\s\S]*?<\/head>/)?.[0] ?? '';
const sources = home.match(/<section[^>]* id="sources"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
const ecosystem = home.match(/<section[^>]* id="ecosystem"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
if (!hero || !nav || !head || /github|riposter|repositor|issue numbers?|\/daily\//i.test(hero + nav + head)) {
  fail('Homepage hero, primary navigation and metadata must stay channel-neutral');
}
if (!hero.includes('href="#sources"') || !hero.includes('href="#explorer"') || !home.includes('id="explorer"')) {
  fail('Homepage hero must link to the available sources and example');
}
if (!ecosystem.includes('href="https://worthythoughts.com/keywords/"') || /worthythoughts/i.test(hero)) {
  fail('WorthyThoughts belongs in the homepage ecosystem section');
}
for (const link of ['/github/', '/daily/', '/daily/settings/']) {
  if (!sources.includes('href="' + link + '"')) fail('Missing homepage source entry point for ' + link);
}
if (!read('sitemap.xml').includes('<loc>https://painspotter.app/github/</loc>')) fail('missing GitHub research page in sitemap');
if (!read('sitemap.xml').includes('<loc>https://painspotter.app/daily/</loc>')) fail('missing daily report in sitemap');
for (const file of ['index.html', 'github/index.html', 'privacy/index.html']) {
  if (!read(file).includes('href="/daily/"')) fail(file + ' missing daily report');
}
for (const file of ['index.html', 'github/index.html']) {
  if (!read(file).includes('href="https://riposter.app/my/github"')) fail(file + ' missing Riposter source search');
}
if (!read('daily/index.html').includes('href="/daily/settings/"')) fail('daily/index.html missing harvesting controls');
if (!/<sneat-sign-in\b[^>]* stylesheet="\/daily\/settings\/sneat-sign-in\.css"/.test(read('daily/settings/index.html'))) {
  fail('harvesting sign-in must reference the same-origin fallback stylesheet');
}
if (!/"crons"\s*:\s*\[\s*\]/.test(wrangler)) fail('Do not deploy a preset schedule');
if (!hasScopedPolicy(read('_headers'))) fail('GitHub API access must be scoped to the review tool');

if (failures.length) {
  console.error(`painspotter.app check failed (${failures.length}):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log('painspotter.app build check ok');
