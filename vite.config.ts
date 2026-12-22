import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// Browsers can keep an installed icon until its manifest URL changes.
function installIcon(size: number, purpose: 'any' | 'maskable') {
  const file = purpose === 'maskable' ? `icon-maskable-${size}.png` : `icon-${size}.png`;
  const src = `icons/${file}`;
  const bytes = readFileSync(new URL(`./public/${src}`, import.meta.url));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  return { src: `${src}?art=${version}`, sizes: `${size}x${size}`, type: 'image/png', purpose };
}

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
      includeManifestIcons: false, // Workbox precaches the PNG files by path.
      manifest: {
        name: 'Tocktivity',
        short_name: 'Tocktivity',
        description: 'Make every tick and tock count. A time tracker for freelancers to run multiple timers at once, track hours by client and project, and create invoices.',
        lang: 'en',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        theme_color: '#0a141b',
        background_color: '#0a141b',
        icons: [
          installIcon(192, 'any'),
          installIcon(512, 'any'),
          installIcon(192, 'maskable'),
          installIcon(512, 'maskable'),
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ttf,txt}', 'assets/NotoSans-LatinExt-*.woff'],
        // The rail's logo is precached explicitly. The remaining brand downloads are public assets.
        globIgnores: ['**/node_modules/**/*', 'brand/**', 'og.png'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // On the very first visit the worker takes over the open page as soon as it is ready, so screens not
        // yet opened still load if the connection drops before a reload. Updates still wait for the prompt.
        clientsClaim: true,
        navigateFallback: 'index.html',
        // Brand downloads are also opened directly from the guide.
        navigateFallbackDenylist: [/\/(?:brand|icons)\//, /\/(?:favicon\.svg|og\.png)(?:\?|$)/],
        // The Japanese, Chinese and Korean faces of the PDF (1 to 3 MB a language) are kept from the first
        // invoice that needs them, not fetched by everyone up front. Their names carry their content's hash.
        runtimeCaching: [{ urlPattern: /\/assets\/[^/]+\.woff$/, handler: 'CacheFirst', options: { cacheName: 'pdf-fonts' } }],
        // The icon content revision is already part of its precache entry.
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^art$/],
      },
    }),
  ],
  resolve: { alias: { $lib: '/src/lib' }, conditions: mode === 'test' ? ['browser'] : undefined },
  build: { target: 'es2022' },
  server: { watch: { ignored: ['**/spikes/**', '**/docs/**', '**/.agent-work/**', '**/tests/**'] } },
  test: { include: ['src/**/*.test.ts'], environment: 'node', setupFiles: ['src/test/setup.ts'], maxWorkers: 8 },
}));
