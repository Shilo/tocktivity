import { defineConfig } from '@playwright/test';

// End-to-end tests run against the production build, in the installed Edge (no browser download).
// Each test opens its own database (`?db=e2e-…`), so tests never share state and can run side by side.
const port = 5190;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? undefined : 4,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'msedge',
    trace: 'retain-on-failure',
    locale: 'en-US',
    timezoneId: 'America/Chicago',
    // The offline test turns the service worker back on; elsewhere it would only add caching between runs.
    serviceWorkers: 'block',
  },
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
