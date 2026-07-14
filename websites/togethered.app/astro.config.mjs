import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://togethered.app',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    // /og-card/ is the render source for the Open Graph image, not a page, and
    // /preview/* is the internal hero-layout comparison. Neither is content.
    sitemap({ filter: (page) => !page.includes('/og-card') && !page.includes('/preview/') }),
  ],
});
