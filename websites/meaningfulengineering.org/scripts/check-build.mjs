// Post-build verification for meaningfulengineering.org.
// Run after `pnpm build`. Exits non-zero with readable failure diagnostics.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = 'https://meaningfulengineering.org';

const failures = [];
function fail(message) {
  failures.push(message);
}

function read(path) {
  if (!existsSync(path)) {
    fail(`missing ${relative(root, path)}`);
    return '';
  }
  return readFileSync(path, 'utf8');
}

function decode(value) {
  return value
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function walkFiles(dir, ext) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walkFiles(path, ext));
    else if (name.endsWith(ext)) files.push(path);
  }
  return files;
}

function assertWellFormedXml(label, xml) {
  if (!xml.trimStart().startsWith('<?xml')) {
    fail(`${label} is not XML`);
    return;
  }
  const stripped = xml
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const tokens = stripped.match(/<\/?[\w:.-]+(?:\s[^<>]*?)?\s*\/?>|[^<]+/g) ?? [];
  const stack = [];
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (token.trim() && stack.length === 0) fail(`${label} has text outside root`);
      continue;
    }
    const name = token.match(/^<\/?\s*([\w:.-]+)/)?.[1];
    if (!name) {
      fail(`${label} has unreadable tag: ${token.slice(0, 40)}`);
      return;
    }
    const closing = token.startsWith('</');
    const selfClosing = !closing && token.endsWith('/>');
    if (selfClosing) continue;
    if (closing) {
      const open = stack.pop();
      if (open !== name) {
        fail(`${label} has mismatched tags: ${open ?? '(none)'} vs ${name}`);
        return;
      }
    } else {
      stack.push(name);
    }
  }
  if (stack.length) fail(`${label} has unclosed tags: ${stack.join(', ')}`);
}

function locs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1].trim()));
}

function findStandaloneSneat(text) {
  // Match capitalized "Sneat" that is NOT followed by Co., Semantics, Dev, Cockpit, or Workbench
  // and NOT part of Sneat.org/Sneat.co domain style or hyphenated slug.
  const regex = /\bSneat(?![\s.\-]+(?:Co\.|Semantics|Dev|Cockpit|Workbench))\b/g;
  const matches = [];
  for (const m of text.matchAll(regex)) {
    const start = Math.max(0, m.index - 24);
    const end = Math.min(text.length, m.index + 36);
    matches.push(text.slice(start, end).replace(/\s+/g, ' ').trim());
  }
  return matches;
}

// 1. Package & vendor-neutral check
const pkgText = read(join(root, 'package.json'));
if (pkgText.includes('@sneat/astro')) fail('package.json must not depend on @sneat/astro');
if (pkgText.toLowerCase().includes('tailwind')) fail('package.json must not include Tailwind');

// 2. Wrangler config checks
const wrangler = read(join(root, 'wrangler.jsonc'));
if (wrangler) {
  if (!/"name"\s*:\s*"meaningfulengineering-org"/.test(wrangler)) {
    fail('wrangler.jsonc must set name to "meaningfulengineering-org"');
  }
  if (!/"not_found_handling"\s*:\s*"404-page"/.test(wrangler)) {
    fail('wrangler.jsonc must set assets.not_found_handling to "404-page"');
  }
  if (!/"html_handling"\s*:\s*"auto-trailing-slash"/.test(wrangler)) {
    fail('wrangler.jsonc must set assets.html_handling to "auto-trailing-slash"');
  }
  for (const domain of ['meaningfulengineering.org', 'www.meaningfulengineering.org']) {
    if (!wrangler.includes(`"${domain}"`)) fail(`wrangler.jsonc missing custom domain ${domain}`);
  }
}

// 3. robots.txt checks
const robots = read(join(dist, 'robots.txt'));
if (robots) {
  if (!/^User-agent:\s\*$/m.test(robots)) fail('robots.txt is missing User-agent: *');
  if (!/^Allow:\s\/$/m.test(robots)) fail('robots.txt is missing Allow: /');
  if (/^Disallow:/m.test(robots)) fail('robots.txt must not disallow any path');
  for (const line of [
    `Sitemap: ${site}/sitemap-index.xml`,
    `Sitemap: ${site}/sitemap.xml`,
  ]) {
    if (!robots.includes(line)) fail(`robots.txt is missing "${line}"`);
  }
}

// 4. llms.txt checks
const llms = read(join(dist, 'llms.txt'));
if (llms) {
  if (/^\s*</.test(llms) || /<html/i.test(llms)) fail('llms.txt must be plain text, not HTML');
  if (!llms.includes('Founded by Sneat Co. Open to everyone.')) {
    fail('llms.txt missing founding attribution');
  }
  const badSneat = findStandaloneSneat(llms);
  if (badSneat.length) fail(`llms.txt contains standalone "Sneat": ${badSneat.join(' | ')}`);
}

// 5. Sitemap XML checks
const indexXml = read(join(dist, 'sitemap-index.xml'));
const pageXml = read(join(dist, 'sitemap-0.xml'));
const aliasXml = read(join(dist, 'sitemap.xml'));
if (indexXml) assertWellFormedXml('sitemap-index.xml', indexXml);
if (pageXml) assertWellFormedXml('sitemap-0.xml', pageXml);
if (aliasXml) assertWellFormedXml('sitemap.xml', aliasXml);
if (pageXml && aliasXml && pageXml !== aliasXml) {
  fail('sitemap.xml must be a copy of sitemap-0.xml');
}
const indexLocs = indexXml ? locs(indexXml) : [];
if (indexXml && !indexLocs.includes(`${site}/sitemap-0.xml`)) {
  fail(`sitemap-index.xml does not point at ${site}/sitemap-0.xml`);
}

if (!existsSync(dist)) {
  console.error('dist/ is missing. Run pnpm build first.');
  process.exit(1);
}

// 6. Inspect built CSS for reduced-motion rule & zero Tailwind
const cssFiles = walkFiles(dist, '.css');
if (cssFiles.length === 0) {
  fail('no built CSS files found in dist/');
} else {
  const combinedCss = cssFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
  if (!/prefers-reduced-motion\s*:\s*reduce/.test(combinedCss)) {
    fail('built CSS is missing @media (prefers-reduced-motion: reduce) rules');
  }
  if (/--tw-ring-|--tw-shadow/.test(combinedCss)) {
    fail('built CSS appears to contain Tailwind utility tokens');
  }
}

// 7. Inspect all HTML files (16 routes + 404.html)
const htmlFiles = walkFiles(dist, '.html');
const indexable = [];
const descriptions = new Map();

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = relative(dist, file).split(sep).join('/');
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1];
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
  const noindex = /<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/.test(html);

  if (!description) {
    fail(`${rel} has no meta description`);
  } else {
    const text = decode(description);
    if (text.length < 120 || text.length > 160) {
      fail(`${rel} description is ${text.length} chars (want 120-160): ${text}`);
    }
    const other = descriptions.get(text);
    if (other) fail(`${rel} description duplicates ${other}`);
    else descriptions.set(text, rel);
  }

  let expected;
  if (rel === '404.html') expected = `${site}/404`;
  else if (rel === 'index.html') expected = `${site}/`;
  else if (rel.endsWith('/index.html')) expected = `${site}/${rel.slice(0, -'index.html'.length)}`;
  else expected = `${site}/${rel}`;

  if (canonical !== expected) {
    fail(`${rel} canonical is ${canonical ?? '(missing)'}, want ${expected}`);
  }

  if (rel === '404.html') {
    if (!noindex) fail('404.html must be noindex');
    if (!html.includes('Page not found')) fail('404.html missing Page not found heading');
  } else if (noindex) {
    fail(`${rel} must not be noindex`);
  } else if (canonical) {
    indexable.push(canonical);
  }

  // Brand rule check: strip <style> and <script> (except JSON-LD which we check as text), check rendered HTML text + attrs
  const visibleAndMeta = decode(
    html
      .replace(/<style\b[\s\S]*?<\/style>/gi, '')
      .replace(/<script\b(?![^>]*application\/ld\+json)[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
  );
  const titleText = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const metaDescText = description ? decode(description) : '';
  const attrValues = [...html.matchAll(/\b(?:alt|aria-label|title)="([^"]*)"/gi)]
    .map((m) => decode(m[1]))
    .join(' ');
  for (const sample of [visibleAndMeta, titleText, metaDescText, attrValues]) {
    const hits = findStandaloneSneat(sample);
    if (hits.length) {
      fail(`${rel} contains standalone "Sneat": ${hits.join(' | ')}`);
      break;
    }
  }

  // Accessibility landmark checks
  if (!/<html\s+lang="en"/.test(html)) fail(`${rel} missing <html lang="en">`);
  if (!/<header\b/.test(html)) fail(`${rel} missing <header> landmark`);
  if (!/<nav\b[^>]*aria-label="Primary navigation"/.test(html)) {
    fail(`${rel} missing primary <nav> aria-label`);
  }
  if (!/<main\b[^>]*id="main-content"/.test(html)) fail(`${rel} missing <main id="main-content">`);
  if (!/<footer\b/.test(html)) fail(`${rel} missing <footer> landmark`);
  if (!/href="#main-content"/.test(html)) fail(`${rel} missing skip-to-content link`);
  const h1Count = (html.match(/<h1\b/g) ?? []).length;
  if (h1Count !== 1) fail(`${rel} has ${h1Count} <h1> elements, want 1`);

  if (rel === 'index.html') {
    const blocks = [
      ...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ].map((m) => m[1]);
    if (blocks.length !== 1) fail(`home page has ${blocks.length} JSON-LD blocks, want 1`);
  } else if (/application\/ld\+json/.test(html)) {
    fail(`${rel} should not emit extra JSON-LD blocks`);
  }

  // Internal link integrity check: every local href="/..." must resolve in dist/
  for (const match of html.matchAll(/\bhref="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    const targetPath = match[1];
    if (targetPath.startsWith('//')) continue;
    const candidate =
      targetPath === '/'
        ? join(dist, 'index.html')
        : targetPath.endsWith('/')
          ? join(dist, targetPath.slice(1), 'index.html')
          : join(dist, targetPath.slice(1));
    if (!existsSync(candidate)) {
      fail(`${rel} has broken internal href="${targetPath}" (missing ${relative(root, candidate)})`);
    }
  }
}

const requiredRoutes = [
  '/',
  '/manifesto/',
  '/desire-driven-development/',
  '/semantics-of-systems/',
  '/system-of-semantics/',
  '/semantic-systems-engineering/',
  '/systems-assurance/',
  '/collective-computation/',
  '/standards/',
  '/architecture/',
  '/case-studies/',
  '/case-studies/transaction-feed/',
  '/research/',
  '/ecosystem/',
  '/community/',
  '/about/',
];

const pageLocs = pageXml ? locs(pageXml) : [];
const expectedLocs = [...indexable].sort();
const actualLocs = [...pageLocs].sort();
if (expectedLocs.join('\n') !== actualLocs.join('\n')) {
  fail(
    `sitemap locs do not match indexable canonicals\n  html: ${expectedLocs.join(', ')}\n  xml:  ${actualLocs.join(', ')}`
  );
}
if (pageLocs.some((loc) => loc.includes('/404'))) fail('sitemap must exclude 404');

for (const route of requiredRoutes) {
  const full = `${site}${route}`;
  if (!pageLocs.includes(full)) fail(`missing required route in sitemap/dist: ${full}`);
}

if (!existsSync(join(dist, '404.html'))) fail('missing dist/404.html');

if (failures.length) {
  console.error(`meaningfulengineering.org check failed (${failures.length}):`);
  for (const msg of failures) console.error(`- ${msg}`);
  process.exit(1);
}

console.log(
  `meaningfulengineering.org check ok (${indexable.length} indexable routes + 404.html, zero standalone Sneat, a11y landmarks, reduced-motion CSS, sitemap, robots.txt, llms.txt)`
);
