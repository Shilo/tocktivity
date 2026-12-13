import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: { $lib: '/src/lib' },
    conditions: process.env.VITEST ? ['browser'] : undefined,
  },
  build: { target: 'es2022' },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    poolOptions: { threads: { maxThreads: 8 } },
  },
});
