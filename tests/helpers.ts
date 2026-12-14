import { expect, type Page } from '@playwright/test';

let counter = 0;

/** Opens the app on a database of its own. Returns the database name so a test can open it again. */
export async function openApp(page: Page, path = '/', db = `e2e-${Date.now()}-${process.pid}-${counter++}`): Promise<string> {
  await page.goto(`/?db=${db}#${path}`);
  await expect(page.getByRole('navigation').first()).toBeVisible();
  return db;
}

/**
 * In-app navigation keeps the `?db=` part of the address, as a person clicking the rail would.
 * "Timers" closes whatever area is open, leaving the timers alone on screen.
 */
export async function goTo(page: Page, name: 'Timers' | 'History' | 'Invoices' | 'Clients'): Promise<void> {
  const rail = page.getByRole('navigation', { name: 'Main' });
  if (name === 'Timers') {
    await rail.getByRole('link', { name: /^Timers/ }).click();
    await expect(page.getByRole('region', { name: 'Timers', exact: true })).toBeVisible();
    return;
  }
  const area = page.getByRole('region', { name, exact: true });
  // The icon of an open area closes it, so only click when its front page is not already showing.
  if (!page.url().endsWith(`#/${name.toLowerCase()}`)) await rail.getByRole('link', { name, exact: true }).click();
  await expect(area).toBeVisible();
}

/** Opens Settings, a page like the other areas. */
export async function openSettings(page: Page) {
  const area = page.getByRole('region', { name: 'Settings', exact: true });
  if (!(await area.isVisible())) await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Settings/ }).click();
  await expect(area).toBeVisible();
  return area;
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
  const area = await openSettings(page);
  await area.getByLabel('Your name', { exact: true }).fill(name);
  await area.getByLabel('Lines under your name').focus();
  await expect(area.getByText('Saved').first()).toBeVisible();
  await page.getByRole('link', { name: 'Close Settings' }).click();
  await expect(area).toBeHidden();
}
