import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { addClient, addTime, goTo, historyRow, openApp, setBusinessName } from './helpers';

/** A business, one client at $100 an hour, and 2.5 hours of finished work. */
async function seed(page: Page): Promise<void> {
  await openApp(page, '/settings');
  await setBusinessName(page, 'Hazel Tree Studio');
  await addClient(page, 'Ivy & Sons', '100');
  await addTime(page, { client: 'Ivy & Sons', date: '2026-03-09', start: '09:00', end: '11:30', note: 'Site audit' });
}

async function createDraft(page: Page): Promise<void> {
  await goTo(page, 'Invoices');
  await page.getByRole('link', { name: /Ivy & Sons.*not yet invoiced/ }).click();
  await expect(page.getByRole('heading', { name: 'New invoice' })).toBeVisible();
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: /Draft invoice for Ivy & Sons/ })).toBeVisible();
}

async function issue(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Issue invoice…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Issue invoice' }).click();
}

test('tracked time becomes an issued invoice with Hours and Hourly Rate, and a PDF', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T09:00:00') });
  await seed(page);
  await createDraft(page);

  const paper = page.getByRole('article', { name: /Invoice/ });
  await expect(paper.getByRole('columnheader', { name: 'Hours', exact: true })).toBeVisible();
  await expect(paper.getByRole('columnheader', { name: 'Hourly Rate' })).toBeVisible();
  await expect(paper).not.toContainText(/Quantity|Unit Price/i);
  const line = paper.getByRole('row', { name: /Site audit/ });
  await expect(line).toContainText('2.50');
  await expect(line).toContainText('$100.00');
  await expect(line).toContainText('$250.00');

  await issue(page);
  await expect(page.getByRole('heading', { name: /INV-0001 for Ivy & Sons/ })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('INV-0001.pdf');
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(5_000);
});

test('an entry on an invoice cannot be billed twice or edited', async ({ page }) => {
  await seed(page);
  await createDraft(page);

  // The draft already reserves the time: nothing is left to invoice.
  await goTo(page, 'Invoices');
  await expect(page.getByRole('heading', { name: 'Ready to invoice' })).toHaveCount(0);
  await page.goto(page.url().replace(/#.*/, '#/invoices/new'));
  await expect(page.getByRole('button', { name: 'Create draft' })).toHaveCount(0);

  await goTo(page, 'Invoices');
  await page.getByRole('link', { name: /Ivy & Sons/ }).click();
  await issue(page);
  await expect(page.getByRole('heading', { name: /INV-0001/ })).toBeVisible();

  // History shows which invoice holds the entry, and the entry opens read-only.
  await goTo(page, 'History');
  await page.getByLabel('Period').selectOption('all');
  const entry = historyRow(page, 'Ivy & Sons');
  await expect(entry).toContainText('INV-0001');
  await entry.click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('heading', { name: 'Invoiced time' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Save' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /Delete/ })).toHaveCount(0);
});

test('paid, unpaid, then void: the number is kept and the time can be invoiced again', async ({ page }) => {
  await seed(page);
  await createDraft(page);
  await issue(page);

  await page.getByRole('button', { name: 'Mark as paid' }).click();
  // The status line under the heading ends with a full stop; the same words on the invoice page do not.
  await expect(page.getByText(/^Paid on .+\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Mark as unpaid' }).click();

  await page.getByRole('button', { name: 'Void this invoice…' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Bill it again later/).check();
  await dialog.getByRole('button', { name: 'Void invoice' }).click();
  await expect(page.getByText(/^Void\. Kept for your records/)).toBeVisible();

  // The voided invoice stays listed, and the time is back under "Ready to invoice".
  await goTo(page, 'Invoices');
  await expect(page.getByRole('link', { name: /INV-0001.*Void/ })).toBeVisible();
  await createDraft(page);
  await issue(page);
  await expect(page.getByRole('heading', { name: /INV-0002 for Ivy & Sons/ })).toBeVisible();
});

test('a draft can be edited: billed hours, a charge, discount and tax all reach the total', async ({ page }) => {
  await seed(page);
  await createDraft(page);

  const hours = page.getByLabel(/^Hours billed for/);
  await hours.fill('2');
  await hours.press('Tab');
  await expect(page.getByText('Tracked 2.50 h.')).toBeVisible();

  await page.getByLabel('Charge description').fill('Stock photos');
  await page.getByLabel(/Charge amount/).fill('40');
  await page.getByLabel(/Charge amount/).press('Enter');

  await page.getByLabel('Discount', { exact: true }).selectOption('percent');
  await page.getByLabel('Discount value').fill('10');
  await page.getByLabel('Discount value').press('Tab');
  await page.getByLabel('Tax name').fill('VAT');
  await page.getByLabel('Tax percent').fill('20');
  await page.getByLabel('Tax percent').press('Tab');

  // 2 h x $100 + $40 = $240; less 10% = $216; plus 20% = $259.20.
  const paper = page.getByRole('article', { name: /Invoice/ });
  await expect(paper).toContainText('$240.00');
  await expect(paper).toContainText('-$24.00');
  await expect(paper).toContainText('$43.20');
  await expect(paper).toContainText('$259.20');

  // Edits survive a reload: a draft has no unsaved state.
  await page.reload();
  await expect(page.getByRole('article', { name: /Invoice/ })).toContainText('$259.20');
});

test('issuing asks for a business name first', async ({ page }) => {
  await openApp(page);
  await addClient(page, 'Juniper Ltd', '80');
  await addTime(page, { client: 'Juniper Ltd', date: '2026-03-09', start: '13:00', end: '14:00' });
  await goTo(page, 'Invoices');
  await page.getByRole('link', { name: /Juniper Ltd.*not yet invoiced/ }).click();
  await page.getByRole('button', { name: 'Create draft' }).click();
  await page.getByRole('button', { name: 'Issue invoice…' }).click();
  await expect(page.getByRole('dialog')).toContainText('Add your business name first');
});
