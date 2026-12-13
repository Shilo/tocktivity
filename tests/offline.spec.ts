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
