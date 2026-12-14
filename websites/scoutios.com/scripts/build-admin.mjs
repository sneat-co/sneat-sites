import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { sneatSignInStyles } from '@sneat/auth-ui/web-component/browser';

const root = new URL('../', import.meta.url);
const config = { bundle: true, format: 'esm', minify: true, absWorkingDir: fileURLToPath(root) };

await Promise.all([
  writeFile(new URL('dist/admin/sneat-sign-in.css', root), sneatSignInStyles),
  build({
    ...config,
    entryPoints: ['../../scripts/operator-auth.mjs'],
    nodePaths: [fileURLToPath(new URL('node_modules/', root))],
    outfile: 'dist/admin/auth.js',
  }),
  build({
    ...config,
    entryPoints: ['src/admin.js'],
    external: ['./auth.js'],
    outfile: 'dist/admin/admin.js',
  }),
]);
