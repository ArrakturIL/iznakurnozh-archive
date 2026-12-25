import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import { textScale } from './scripts/text-scale.mjs';

export default defineConfig({
  output: 'static',
  adapter: vercel(),
  vite: { css: { postcss: { plugins: [textScale] } } },
  site: process.env.SITE_URL || 'https://example.invalid',
});
