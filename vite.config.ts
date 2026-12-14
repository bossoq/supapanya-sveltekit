import adapter from '@sveltejs/adapter-vercel'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      // Consult https://kit.svelte.dev/docs/integrations#preprocessors
      // for more information about preprocessors
      preprocess: vitePreprocess(),
      // next to the Supabase database (Singapore); the Vercel project is set to sin1 as well
      adapter: adapter({ regions: ['sin1'] }),
      // SvelteKit adds a nonce for its own inline scripts; nothing else may run inline
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'script-src': [
            'self',
            'https://www.googletagmanager.com',
            // @vercel/analytics loads its debug script from here in dev
            'https://va.vercel-scripts.com',
            // Cloudflare Web Analytics, if cfToken in +layout.svelte is turned back on
            'https://static.cloudflareinsights.com'
          ],
          // Svelte transitions and the editor set inline styles
          'style-src': ['self', 'unsafe-inline'],
          // post images can come from any host an article links to (R2, older storage)
          'img-src': ['self', 'data:', 'blob:', 'https:'],
          'font-src': ['self', 'data:'],
          'media-src': ['self', 'blob:', 'https://vod.supapanya.com'],
          'connect-src': [
            'self',
            'https://vod.supapanya.com',
            'https://*.google-analytics.com',
            // GA4 posts hits to the bare analytics.google.com, which *.analytics.google.com doesn't cover
            'https://analytics.google.com',
            'https://*.analytics.google.com',
            'https://*.googletagmanager.com',
            // GA4 with Google signals
            'https://www.google.com',
            'https://*.g.doubleclick.net',
            'https://cloudflareinsights.com'
          ],
          // hls.js runs its transmuxer in a blob: worker
          'worker-src': ['self', 'blob:'],
          'frame-src': ['https://www.facebook.com', 'https://www.google.com'],
          'frame-ancestors': ['none'],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['self']
        }
      }
    })
  ],
  test: {
    include: ['src/**/*.{test,spec}.{js,ts}'],
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest-setup.ts']
  }
})
