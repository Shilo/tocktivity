import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig(({ mode }) => ({
  plugins: [svelte()],
  resolve: {
    alias: { $lib: '/src/lib' },
    // Vitest runs in Node; this makes it load Svelte's browser build for component code.
    conditions: mode === 'test' ? ['browser'] : undefined,
  },
  build: { target: 'es2022' },
  server: { watch: { ignored: ['**/spikes/**', '**/docs/**', '**/.agent-work/**'] } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    maxWorkers: 8,
  },
}));
