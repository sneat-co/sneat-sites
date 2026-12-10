// Astro writes sitemap-index.xml + sitemap-0.xml. Also publish the urlset at
// /sitemap.xml, which is the path most crawlers request before reading robots.txt.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const source = join(dist, 'sitemap-0.xml');
if (!existsSync(source)) {
  console.error('copy-sitemap: dist/sitemap-0.xml is missing. Run astro build first.');
  process.exit(1);
}
copyFileSync(source, join(dist, 'sitemap.xml'));
