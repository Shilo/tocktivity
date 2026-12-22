import { expect, test } from '@playwright/test';
import { addClient, addTime, goTo, openApp, openSettings, setBusinessName } from './helpers';

test('a chosen language changes words and figures, is remembered, and leaves issued invoices as they were', async ({ page }) => {
  await openApp(page, '/settings');
  await setBusinessName(page, 'Hazel Tree Studio');
  for (const client of ['Ivy & Sons', 'Fernbank']) {
    await addClient(page, client, '1200');
    await addTime(page, { client, date: '2026-03-09', start: '09:00', end: '11:30', note: 'Site audit' });
  }
  await goTo(page, 'Invoices');
  await page.getByRole('link', { name: /Ivy & Sons.*not yet invoiced/ }).click();
  await page.getByRole('button', { name: 'Create draft' }).click();
  await page.getByRole('button', { name: 'Issue invoice…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Issue invoice' }).click();
  await expect(page.getByRole('heading', { name: /INV-0001/ })).toBeVisible();

  const settings = await openSettings(page);
  const language = settings.getByLabel('Language');
  // Automatic says which language it is, and an open list takes Escape for itself: Settings stays.
  await expect(language.locator('option').first()).toHaveText('Automatic · English');
  await language.click();
  await page.keyboard.press('Escape');
  await expect(settings).toBeVisible();
  await language.selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.reload();
  await expect(page.getByLabel('Sprache')).toHaveValue('de');

  // An invoice written from now on is German, down to its figures.
  await page.getByRole('link', { name: 'Rechnungen', exact: true }).click();
  await page.getByRole('link', { name: /Fernbank/ }).click();
  await page.getByRole('button', { name: 'Entwurf erstellen' }).click();
  const paper = page.getByRole('article');
  await expect(paper.getByRole('columnheader', { name: 'Stundensatz' })).toBeVisible();
  const line = paper.getByRole('row', { name: /Site audit/ });
  await expect(line).toContainText('2,50');
  await expect(line).toContainText(/3\.000,00\s\$/);

  // The one already sent keeps the words and figures it was issued with.
  await page.getByRole('link', { name: 'Rechnungen', exact: true }).click();
  await page.getByRole('link', { name: /INV-0001/ }).click();
  await expect(paper.getByRole('columnheader', { name: 'Hourly Rate' })).toBeVisible();
  await expect(paper.getByRole('row', { name: /Site audit/ })).toContainText('$3,000.00');
});

test.describe('in a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('the app opens in French', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByRole('link', { name: 'Factures', exact: true })).toBeVisible();
  });
});
