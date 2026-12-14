import { expect, type Page } from '@playwright/test';

let counter = 0;

/** Opens the app on a database of its own. Returns the database name so a test can open it again. */
export async function openApp(page: Page, path = '/', db = `e2e-${Date.now()}-${process.pid}-${counter++}`): Promise<string> {
  await page.goto(`/?db=${db}#${path}`);
  await expect(page.getByRole('navigation').first()).toBeVisible();
  return db;
}

/**
 * In-app navigation keeps the `?db=` part of the address, as a person clicking the strip would.
 * The timer board is always on screen in a wide window, so "Timers" is a link only while an area covers it.
 */
export async function goTo(page: Page, name: 'Timers' | 'History' | 'Invoices' | 'Clients'): Promise<void> {
  if (name === 'Timers') {
    const home = page.getByRole('banner').getByRole('link', { name: /^Timers/ });
    if (await home.isVisible()) await home.click();
    return;
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
  await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
}

/** Opens Settings, which is a sheet over whatever is on screen. */
export async function openSettings(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: /^Settings/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Settings' });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Types into the start field and presses Enter: the one gesture that starts a timer. */
export async function startTimer(page: Page, text: string, note?: string): Promise<void> {
  const field = page.getByRole('combobox', { name: /Start a timer/ });
  await field.click();
  await field.fill(text);
  await field.press('Enter');
  // Focus lands in the new timer's note field.
  const noteField = page.getByPlaceholder('What are you working on?');
  await expect(noteField).toBeFocused();
  if (note) await noteField.fill(note);
  await noteField.press('Enter');
}

/** The row of an active timer, found by its client or project name. */
export function timerRow(page: Page, name: string) {
  return page.getByRole('list', { name: 'Active timers' }).getByRole('listitem').filter({ hasText: name });
}

/** A row in History, found by any text on it. Its accessible name is its own text, read as a sentence. */
export function historyRow(page: Page, text: string) {
  return page.getByRole('region', { name: 'History', exact: true }).getByRole('listitem').filter({ hasText: text }).getByRole('button');
}

export async function addClient(page: Page, name: string, rate: string): Promise<void> {
  await goTo(page, 'Clients');
  await page.getByRole('button', { name: 'New client' }).first().click();
  // A client is typed into the list itself: Enter creates it and opens its rate for typing.
  const field = page.getByRole('textbox', { name: 'Client name' });
  await field.fill(name);
  await field.press('Enter');
  const rateField = page.getByRole('textbox', { name: `Hourly rate for ${name}` });
  await rateField.fill(rate);
  await rateField.press('Enter');
  await expect(page.getByRole('button', { name: new RegExp(`^${name}, `) })).toBeVisible();
}

export async function addTime(page: Page, opts: { client: string; date: string; start: string; end: string; note?: string }): Promise<void> {
  await goTo(page, 'History');
  await page.getByRole('button', { name: 'Add time' }).first().click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Client').selectOption({ label: opts.client });
  if (opts.note) await panel.getByLabel('Note').fill(opts.note);
  await panel.getByLabel('Date').fill(opts.date);
  await panel.getByLabel('Start', { exact: true }).fill(opts.start);
  await panel.getByLabel('End', { exact: true }).fill(opts.end);
  await panel.getByRole('button', { name: 'Add time' }).click();
  await expect(panel).toBeHidden();
}

/** Sets the name that prints on invoices. Settings saves a field when you leave it; there is no Save button. */
export async function setBusinessName(page: Page, name: string): Promise<void> {
  const open = page.getByRole('dialog', { name: 'Settings' });
  const sheet = (await open.isVisible()) ? open : await openSettings(page);
  await sheet.getByLabel('Your name', { exact: true }).fill(name);
  await sheet.getByLabel('Lines under your name').focus();
  await expect(sheet.getByText('Saved').first()).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
}
