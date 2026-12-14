import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const config = { bundle: true, format: 'esm', minify: true, absWorkingDir: fileURLToPath(root) };

await Promise.all([
  build({
    ...config,
    entryPoints: ['src/operator-auth.js'],
    outfile: 'dist/admin/auth.js',
  }),
  build({
    ...config,
    entryPoints: ['src/admin.js'],
    external: ['./auth.js'],
    outfile: 'dist/admin/admin.js',
  }),
]);
