import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  plugins: [
    svelte(),
    // Installable and fully usable offline: app assets are cached on first visit, including the
    // PDF generator. A new version waits until the person agrees to reload ("prompt"), so a running
    // session is never swapped underneath them.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.ico', 'brand/inline.svg'],
      manifest: {
        name: 'Tocktivity',
        short_name: 'Tocktivity',
        description: 'Make every tick and tock count. A time tracker for freelancers. Track your hours and bill for your work, right in your browser.',
        lang: 'en',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        theme_color: '#0a141b',
        background_color: '#0a141b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ttf,txt}'],
        // The rail's logo is precached explicitly. The remaining brand downloads are public assets.
        globIgnores: ['**/node_modules/**/*', 'brand/**', 'og.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // On the very first visit the worker takes over the open page as soon as it is ready, so screens not
        // yet opened still load if the connection drops before a reload. Updates still wait for the prompt.
        clientsClaim: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  resolve: { alias: { $lib: '/src/lib' }, conditions: mode === 'test' ? ['browser'] : undefined },
  build: { target: 'es2022' },
  server: { watch: { ignored: ['**/spikes/**', '**/docs/**', '**/.agent-work/**', '**/tests/**'] } },
  test: { include: ['src/**/*.test.ts'], environment: 'node', maxWorkers: 8 },
}));
