import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const config = { bundle: true, format: 'esm', minify: true, absWorkingDir: fileURLToPath(root) };

await Promise.all([
  build({
    ...config,
    stdin: {
      // Both operator consoles use the same Firebase project, Google flow and memory-only session.
      contents: await readFile(new URL('../painspotter.app/src/auth.js', root), 'utf8'),
      resolveDir: config.absWorkingDir,
    },
    outfile: 'dist/admin/auth.js',
  }),
  build({
    ...config,
    entryPoints: ['src/admin.js'],
    external: ['./auth.js'],
    outfile: 'dist/admin/admin.js',
  }),
]);
