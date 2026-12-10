import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const isDevelopmentServer = process.argv.includes('dev');
const certificateDirectory = process.env.WORKBENCH_LOCALHOST_TLS_DIR ??
  join(homedir(), 'Library', 'Application Support', 'workbench', 'localhost-tls');

// https://astro.build/config
export default defineConfig({
  site: 'https://sneat.family',
  // Keep the whole marketing surface on trailing-slash directory URLs so links,
  // canonicals and Cloudflare's html_handling all agree.
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  // @astrojs/sitemap auto-discovers pages and excludes 404. Draft/utility pages
  // carry their own <meta noindex>, so keeping them in the sitemap is harmless.
  // /app/ is a copy of the homepage whose canonical is /, so it stays out.
  integrations: [sitemap({ filter: (page) => new URL(page).pathname !== '/app/' })],
  ...(isDevelopmentServer ? {
    server: {
      host: 'sneat-family.dev.localhost',
      port: 4321,
    },
    vite: {
      server: {
        https: {
          cert: readFileSync(join(certificateDirectory, 'localhost.pem')),
          key: readFileSync(join(certificateDirectory, 'localhost-key.pem')),
        },
      },
    },
  } : {}),
});
