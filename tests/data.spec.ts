import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addClient, addTime, goTo, historyRow, openApp, openSettings } from './helpers';

test('History totals add up, filters narrow the list, and CSV export matches', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T15:00:00') });
  await openApp(page);
  await addClient(page, 'Kestrel Films', '90');
  await addClient(page, 'Larch Legal', '120');
  await addTime(page, { client: 'Kestrel Films', date: '2026-03-10', start: '09:00', end: '10:30', note: 'Storyboard' });
  await addTime(page, { client: 'Larch Legal', date: '2026-03-10', start: '11:00', end: '11:45', note: 'Contract review' });
  await addTime(page, { client: 'Kestrel Films', date: '2026-03-09', start: '14:00', end: '16:00', note: 'Edit pass' });

  await goTo(page, 'History');
  const today = page.getByRole('region', { name: /^Today/ });
  await expect(today.getByRole('heading')).toBeVisible();
  await expect(today).toContainText('2 hours 15 minutes'); // 1:30 + 0:45
  const main = page.getByRole('main');
  await expect(main).toContainText('3 entries');

  await page.getByLabel('Client', { exact: true }).selectOption({ label: 'Kestrel Films' });
  await expect(main).toContainText('2 entries');
  await page.getByLabel('Search notes').fill('story');
  await expect(main).toContainText('1 entry');
  await expect(historyRow(page, 'Kestrel Films')).toContainText('Storyboard');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export CSV' }).click();
  const csv = (await readFile(await (await download).path())).toString('utf8');
  const rows = csv.trim().split(/\r\n/);
  expect(rows).toHaveLength(2); // header + the one filtered entry
  expect(rows[1]).toContain('Kestrel Films');
  expect(rows[1]).toContain('Storyboard');
});

test('an entry can be corrected, and a manual entry can run past midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T15:00:00') });
  await openApp(page);
  await addClient(page, 'Maple Row', '75');
  await addTime(page, { client: 'Maple Row', date: '2026-03-09', start: '22:00', end: '01:30', note: 'Launch night' });

  await page.getByLabel('Period').selectOption('all');
  const entry = historyRow(page, 'Maple Row');
  await expect(entry).toContainText('3 hours 30 minutes');
  await expect(entry).toContainText('(next day)');

  await entry.click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Note').fill('Launch night support');
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(panel).toBeHidden();
  await expect(historyRow(page, 'Maple Row')).toContainText('Launch night support');
});

test('a backup file restores everything into an empty browser', async ({ page, browser }) => {
  await openApp(page);
  await addClient(page, 'Nettle & Finch', '110');
  await addTime(page, { client: 'Nettle & Finch', date: '2026-03-09', start: '09:00', end: '12:00', note: 'Workshop' });

  await openSettings(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const backupPath = await (await download).path();
  const backup = JSON.parse((await readFile(backupPath)).toString('utf8'));
  expect(backup.format).toBe('tocktivity-backup');
  await expect(page.getByText(/Backed up just now/)).toBeVisible();

  // A different browser profile: nothing is shared but the file.
  const fresh = await browser.newContext();
  try {
    const other = await fresh.newPage();
    await openApp(other, '/settings');
    await other.locator('input[type="file"]').setInputFiles(backupPath);
    const dialog = other.getByRole('dialog', { name: /Restore/ });
    await expect(dialog).toContainText('1 client');
    const safety = other.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Save a copy and restore' }).click();
    await safety;
    await expect(other.getByRole('navigation').first()).toBeVisible();
    await goTo(other, 'Clients');
    await expect(other.getByRole('button', { name: /^Nettle & Finch, / })).toBeVisible();
    await goTo(other, 'History');
    await other.getByLabel('Period').selectOption('all');
    await expect(historyRow(other, 'Nettle & Finch')).toContainText('Workshop');
    await expect(historyRow(other, 'Nettle & Finch')).toContainText('3 hours');
  } finally {
    await fresh.close();
  }
});

test('a file that is not a backup is refused and nothing changes', async ({ page }, info) => {
  await openApp(page);
  await addClient(page, 'Oak Lane', '60');
  const sheet = await openSettings(page);
  await page.locator('input[type="file"]').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(sheet).toBeVisible();
  await goTo(page, 'Clients');
  await expect(page.getByRole('button', { name: /^Oak Lane, / })).toBeVisible();
  expect(info.errors).toHaveLength(0);
});

test('Settings saves what was typed when the page is left, without a Save button', async ({ page }) => {
  await openApp(page);
  let sheet = await openSettings(page);
  await sheet.getByLabel('Your name', { exact: true }).fill('Rowan Vale');
  // Tab through the next field without typing: it must not be written, and the name must be saved.
  await page.keyboard.press('Tab');
  await expect(sheet.getByLabel('Lines under your name')).toBeFocused();
  await page.keyboard.type('Illustration\n12 Mill Road');
  // Escape belongs to the field while the cursor is in it: Settings stays.
  await page.keyboard.press('Escape');
  await expect(sheet).toBeVisible();
  // Leaving for the timers with the cursor still in the field saves what was typed.
  await goTo(page, 'Timers');
  await expect(sheet).toBeHidden();

  await page.reload();
  sheet = await openSettings(page);
  await expect(sheet.getByLabel('Your name', { exact: true })).toHaveValue('Rowan Vale');
  await expect(sheet.getByLabel('Lines under your name')).toHaveValue('Illustration\n12 Mill Road');

  // A number that cannot be stored says so and is not saved.
  await sheet.getByText('Invoice defaults').click();
  const next = sheet.getByLabel('Next number');
  await next.fill('0');
  await next.blur();
  await expect(sheet.locator('#i-next-msg')).toContainText('whole number');
});
