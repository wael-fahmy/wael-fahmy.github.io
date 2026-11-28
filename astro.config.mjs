// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// User site repo: served at the domain root, so no `base`.
export default defineConfig({
  site: 'https://wael-fahmy.github.io',
  integrations: [mdx(), sitemap()],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
});
