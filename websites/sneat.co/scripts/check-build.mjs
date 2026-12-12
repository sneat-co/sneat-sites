// Lightweight post-build check for the sneat.co static output.
// Run after `astro build`. Exits non-zero with a readable message on failure.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = 'https://sneat.co';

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

function walkHtml(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walkHtml(path));
    else if (name.endsWith('.html')) files.push(path);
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
      if (token.trim() && stack.length === 0) fail(`${label} has text outside the root`);
      continue;
    }
    const name = token.match(/^<\/?\s*([\w:.-]+)/)?.[1];
    if (!name) {
      fail(`${label} has an unreadable tag: ${token.slice(0, 40)}`);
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
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((match) => decode(match[1].trim()));
}

const wrangler = read(join(root, 'wrangler.jsonc'));
if (wrangler && !/"not_found_handling"\s*:\s*"404-page"/.test(wrangler)) {
  fail('wrangler.jsonc must set assets.not_found_handling to "404-page" so unknown URLs return 404');
}

const robots = read(join(dist, 'robots.txt'));
if (robots) {
  if (!/^User-agent:\s\*$/m.test(robots)) fail('robots.txt is missing User-agent: *');
  if (!/^Allow:\s\/$/m.test(robots)) fail('robots.txt is missing Allow: /');
  if (/^Disallow:/m.test(robots)) fail('robots.txt must not disallow any path');
  for (const sitemapLine of [
    'Sitemap: https://sneat.co/sitemap-index.xml',
    'Sitemap: https://sneat.co/sitemap.xml',
  ]) {
    if (!robots.includes(sitemapLine)) fail(`robots.txt is missing "${sitemapLine}"`);
  }
  for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'PerplexityBot', 'CCBot']) {
    if (!new RegExp(`^User-agent:\\s${bot}$`, 'm').test(robots)) {
      fail(`robots.txt does not name ${bot}`);
    }
  }
}

const llms = read(join(dist, 'llms.txt'));
if (llms) {
  if (/^\s*</.test(llms) || /<html/i.test(llms)) fail('llms.txt must be plain text, not HTML');
  for (const phrase of [
    'Sneat Co.',
    'Sweet & neat',
    'Alexander Trakhimenok',
    'https://sneat.co/products/',
    'https://github.com/sneat-co',
    'people, spaces, events, assets and money',
    'fictional',
  ]) {
    if (!llms.includes(phrase)) fail(`llms.txt is missing "${phrase}"`);
  }
  for (const phrase of ['seed round', 'million', 'billion', 'valuation']) {
    if (llms.toLowerCase().includes(phrase)) fail(`llms.txt must not state "${phrase}"`);
  }
}

const indexXml = read(join(dist, 'sitemap-index.xml'));
const pageXmlPath = join(dist, 'sitemap-0.xml');
const pageXml = read(pageXmlPath);
const aliasXml = read(join(dist, 'sitemap.xml'));
if (indexXml) assertWellFormedXml('sitemap-index.xml', indexXml);
if (pageXml) assertWellFormedXml('sitemap-0.xml', pageXml);
if (aliasXml) assertWellFormedXml('sitemap.xml', aliasXml);
if (pageXml && aliasXml && pageXml !== aliasXml) {
  fail('sitemap.xml must be a copy of sitemap-0.xml');
}

const indexLocs = indexXml ? locs(indexXml) : [];
if (indexXml && !indexLocs.includes(`${site}/sitemap-0.xml`)) {
  fail(`sitemap-index.xml does not point at ${site}/sitemap-0.xml (got ${indexLocs.join(', ') || 'nothing'})`);
}

if (!existsSync(dist)) {
  console.error('dist/ is missing. Run pnpm build first.');
  process.exit(1);
}

const htmlFiles = walkHtml(dist);
const indexable = [];
const descriptions = new Map();

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = relative(dist, file).split(sep).join('/');
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1];
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
  const noindex = /<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/.test(html);
  const label = rel;

  if (!description) {
    fail(`${label} has no meta description`);
  } else {
    const text = decode(description);
    if (text.length < 120 || text.length > 160) {
      fail(`${label} description is ${text.length} chars (want 120–160): ${text}`);
    }
    const other = descriptions.get(text);
    if (other) fail(`${label} description duplicates ${other}`);
    else descriptions.set(text, label);
  }

  let expected;
  // 404.html is served at /404 (no trailing slash) by Workers html_handling.
  if (rel === '404.html') expected = `${site}/404`;
  else if (rel === 'index.html') expected = `${site}/`;
  else if (rel.endsWith('/index.html')) expected = `${site}/${rel.slice(0, -'index.html'.length)}`;
  else expected = `${site}/${rel}`;

  if (canonical !== expected) {
    fail(`${label} canonical is ${canonical ?? '(missing)'}, want ${expected}`);
  }

  if (rel === '404.html') {
    if (!noindex) fail('404.html must be noindex');
    if (!html.includes('Page not found')) fail('404.html is missing the not-found heading');
  } else if (noindex) {
    fail(`${label} is noindex; only the 404 page should be`);
  } else if (canonical) {
    indexable.push(canonical);
  }

  if (rel === 'index.html') {
    const blocks = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    if (blocks.length !== 1) fail(`home page has ${blocks.length} JSON-LD blocks, want 1`);
    for (const block of blocks) {
      try {
        const data = JSON.parse(block);
        const types = (data['@graph'] ?? []).map((node) => node['@type']);
        for (const type of ['Organization', 'WebSite']) {
          if (!types.includes(type)) fail(`home JSON-LD is missing ${type}`);
        }
        const org = (data['@graph'] ?? []).find((node) => node['@type'] === 'Organization');
        if (org && org.name !== 'Sneat Co.') fail(`Organization name is ${org?.name}`);
        if (org && org.url !== `${site}/`) fail(`Organization url is ${org?.url}`);
      } catch (error) {
        fail(`home JSON-LD is not valid JSON: ${error.message}`);
      }
    }
  } else if (rel === 'about/tech-stack/index.html') {
    const block = html.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    try {
      const types = JSON.parse(block).map((node) => node['@type']);
      if (!types.includes('AboutPage') || !types.includes('BreadcrumbList')) fail(`${label} is missing AboutPage or BreadcrumbList`);
    } catch {
      fail(`${label} has invalid JSON-LD`);
    }
    if (!html.includes('<h1>What powers the Sneat Co. ecosystem</h1>')) fail(`${label} has no page H1`);
  } else if (/application\/ld\+json/.test(html)) {
    fail(`${label} has JSON-LD; Organization and WebSite belong on the home page only`);
  }
}

const pageLocs = pageXml ? locs(pageXml) : [];
const expectedLocs = [...indexable].sort();
const actualLocs = [...pageLocs].sort();
if (expectedLocs.join('\n') !== actualLocs.join('\n')) {
  fail(`sitemap locs do not match indexable canonicals\n  html: ${expectedLocs.join(', ')}\n  xml:  ${actualLocs.join(', ')}`);
}
if (pageLocs.some((loc) => loc.includes('/404'))) fail('sitemap includes the 404 page');
if (pageLocs.some((loc) => !loc.startsWith(`${site}/`))) fail('sitemap contains a URL outside https://sneat.co/');

const required = [
  `${site}/`,
  `${site}/products/`,
  `${site}/intelligence-ecosystem/`,
  `${site}/verticals/`,
  `${site}/sport/`,
  `${site}/open-source/`,
  `${site}/about/`,
  `${site}/about/tech-stack/`,
  `${site}/about/origin-story/`,
  `${site}/for-investors/`,
  `${site}/for-investors/intelligence/`,
  `${site}/for-investors/semantics/`,
  `${site}/semantics/`,
];
for (const url of required) {
  if (!pageLocs.includes(url)) fail(`sitemap is missing ${url}`);
}

const intelligence = read(join(dist, 'intelligence-ecosystem/index.html'));
if (intelligence) {
  if ((intelligence.match(/<h1\b/g) ?? []).length !== 1) fail('intelligence ecosystem must have exactly one H1');
  for (const href of [
    'https://riposter.app/',
    'https://worthythoughts.com/',
    'https://painspotter.app/',
    'https://scoutios.com/',
    '/products/',
  ]) {
    if (!intelligence.includes(`href="${href}"`)) fail(`intelligence ecosystem is missing destination ${href}`);
  }
  for (const id of ['products', 'how-it-connects', 'riposter', 'worthy', 'painspotter']) {
    if (!intelligence.includes(`id="${id}"`)) fail(`intelligence ecosystem is missing anchor ${id}`);
  }
}
const productsPage = read(join(dist, 'products/index.html'));
if (!productsPage.includes('href="/intelligence-ecosystem/"')) fail('products page must link to the intelligence ecosystem');

if (failures.length) {
  console.error(`sneat.co build check failed (${failures.length}):`);
  for (const message of failures) console.error(`- ${message}`);
  process.exit(1);
}

console.log(`sneat.co build check ok (${indexable.length} indexable pages, sitemap, robots.txt, llms.txt, 404)`);
