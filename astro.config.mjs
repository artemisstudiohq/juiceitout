// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// Pages are server-rendered on Cloudflare Workers by default so that blog posts,
// announcements and stock/price changes made in the admin dashboard show up
// immediately. Purely static pages opt in with `export const prerender = true`.
export default defineConfig({
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  site: 'https://juiceitout.workers.dev',
  devToolbar: { enabled: false },
});
