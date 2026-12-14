import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const absWorkingDir = fileURLToPath(root);

await build({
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
});
