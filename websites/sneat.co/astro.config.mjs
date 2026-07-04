import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://sneat.co',
  // Preserve the existing URL shape (/for-investors/, /open-source/, ...)
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
});
