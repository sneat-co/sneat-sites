import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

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
  integrations: [sitemap()],
});
