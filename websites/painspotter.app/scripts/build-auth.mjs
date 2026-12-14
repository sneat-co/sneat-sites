import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { sneatSignInStyles } from '@sneat/auth-ui/web-component/browser';

const root = new URL('../', import.meta.url);
const absWorkingDir = fileURLToPath(root);

await Promise.all([
  writeFile(new URL('dist/daily/settings/sneat-sign-in.css', root), sneatSignInStyles),
  build({
    bundle: true,
    format: 'esm',
    minify: true,
    absWorkingDir,
    nodePaths: [fileURLToPath(new URL('node_modules/', root))],
    stdin: {
      contents: "export { defineSneatSignIn, logOut, signInWithProvider } from '../../scripts/operator-auth.mjs';",
      resolveDir: absWorkingDir,
    },
    outfile: 'dist/daily/settings/auth.js',
  }),
]);
