import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('homepage provides a direct entry to the Sneat.Family Card experience', async () => {
  const homepage = await readFile(new URL('../src/components/HomePage.astro', import.meta.url), 'utf8');

  assert.match(homepage, /href="\/card\/"/);
  assert.match(homepage, />Explore Sneat\.Family Cards</);
});
