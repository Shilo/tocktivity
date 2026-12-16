import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addClient, addTime, goTo, openApp, startTimer, timerRow } from './helpers';

// The only spec that lets the service worker run: it is what makes the app work without a network.
test.use({ serviceWorkers: 'allow' });

test('after one visit the app loads, tracks time and makes a PDF with no network', async ({ page, context }) => {
  const db = await openApp(page);
  // An active worker has finished caching every file of the build, and takes over the open page.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await addClient(page, 'Pine & Quill', '90');
  await addTime(page, { client: 'Pine & Quill', date: '2026-03-09', start: '10:00', end: '12:00', note: 'Editing' });

  await context.setOffline(true);

  // A screen never opened while online still loads: its code comes from the worker's cache.
  await goTo(page, 'Invoices');
  await expect(page.getByRole('link', { name: /Pine & Quill.*not yet invoiced/ })).toBeVisible();

  // A full reload with no network.
  await page.goto(`/?db=${db}#/`);
  await page.reload();
  await expect(page.getByRole('navigation').first()).toBeVisible();

  // Timers work offline, and so do screens that were never opened while online.
  await startTimer(page, 'Pine & Quill');
  await expect(timerRow(page, 'Pine & Quill').getByRole('button', { name: /^Pause/ })).toBeVisible();

  await goTo(page, 'Invoices');
  await page.getByRole('link', { name: /Pine & Quill.*not yet invoiced/ }).click();
  await page.getByRole('button', { name: 'Create draft' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download draft PDF' }).click();
  const bytes = await readFile(await (await download).path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('serves brand downloads online and the current install icons and wordmark offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  // Navigating to a public download must bypass the app shell fallback.
  for (const [path, type] of [['/brand/icon.svg', 'image/svg+xml'], ['/og.png?preview=1', 'image/png']] as const) {
    const response = await page.goto(path);
    expect(response?.headers()['content-type']).toContain(type);
  }

  await openApp(page);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Show the names' }).click();
  const wordmark = page.locator('img[src$="/brand/inline.svg"]');
  await expect(wordmark).toBeVisible();
  await expect.poll(() => wordmark.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  const icons = await page.evaluate(async () => {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
    const { icons } = await (await fetch(manifestLink.href)).json() as {
      icons: { src: string; sizes: string }[];
    };
    return Promise.all(icons.map(async ({ src, sizes }) => {
      const url = new URL(src, manifestLink.href);
      const image = await createImageBitmap(await (await fetch(url)).blob());
      return { version: url.searchParams.get('art'), actual: `${image.width}x${image.height}`, expected: sizes };
    }));
  });
  expect(icons).toHaveLength(4);
  for (const { version, actual, expected } of icons) {
    expect(version).toMatch(/^[a-f0-9]{12}$/);
    expect(actual).toBe(expected);
  }
});
