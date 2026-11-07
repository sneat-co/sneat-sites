import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://sneat.co',
  // Preserve the existing URL shape (/for-investors/, /open-source/, ...)
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  // Writes dist/sitemap-index.xml (and sitemap-0.xml). 404 is a real route
  // but must not be advertised to crawlers.
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
});
