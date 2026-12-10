import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// /app/ is an exact copy of the homepage for social and campaign links; its
// canonical must point to / so search engines index one page, not two.
test('/app/ renders the homepage with its canonical set to /', async () => {
  const home = await readFile(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/pages/app/index.astro', import.meta.url), 'utf8');
  assert.match(home, /<HomePage \/>/);
  assert.match(app, /<HomePage canonicalPath="\/" \/>/);
});

test('/app/ is left out of the sitemap', async () => {
  const config = await readFile(new URL('../astro.config.mjs', import.meta.url), 'utf8');
  assert.match(config, /pathname !== '\/app\/'/);
});
