import { expect, type Page } from '@playwright/test';

let counter = 0;

/** Opens the app on a database of its own. Returns the database name so a test can open it again. */
export async function openApp(page: Page, path = '/', db = `e2e-${Date.now()}-${process.pid}-${counter++}`): Promise<string> {
  await page.goto(`/?db=${db}#${path}`);
  await expect(page.getByRole('navigation').first()).toBeVisible();
  return db;
}

/** In-app navigation keeps the `?db=` part of the address, as a person clicking the bar would. */
export async function goTo(page: Page, name: 'Timers' | 'History' | 'Invoices' | 'Clients'): Promise<void> {
  await page.getByRole('navigation').first().getByRole('link', { name: new RegExp(`^${name}`) }).click();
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
  return page.getByRole('main').getByRole('listitem').filter({ hasText: text }).getByRole('button');
}

export async function addClient(page: Page, name: string, rate: string): Promise<void> {
  await goTo(page, 'Clients');
  await page.getByRole('button', { name: 'New client' }).first().click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel(/Default hourly rate/).fill(rate);
  await page.getByRole('button', { name: 'Add client' }).click();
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

export async function setBusinessName(page: Page, name: string): Promise<void> {
  await page.getByRole('link', { name: 'Settings' }).first().click();
  const section = page.getByRole('region', { name: 'Your business' });
  await section.getByLabel('Business name').fill(name);
  await section.getByRole('button', { name: 'Save' }).click();
  await expect(section.getByRole('button', { name: 'Save' })).toBeDisabled();
}
