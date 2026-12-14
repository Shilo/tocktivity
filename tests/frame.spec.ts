import { expect, test, type Page } from '@playwright/test';
import { openApp, startTimer } from './helpers';

const areas = ['History', 'Invoices', 'Clients', 'Settings'] as const;
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const rail = (page: Page) => page.getByRole('navigation', { name: 'Main' });

test('the app opens on the timers alone, and an area appears only when asked for', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page);
  await startTimer(page, 'Marsh & Reed');

  await expect(region(page, 'Timers')).toBeVisible();
  for (const name of areas) await expect(region(page, name)).toHaveCount(0);

  // Opening History puts it beside the timers; both are on screen.
  await rail(page).getByRole('link', { name: 'History', exact: true }).click();
  await expect(region(page, 'History')).toBeVisible();
  await expect(region(page, 'Timers')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause Marsh & Reed' })).toBeVisible();

  // Every way back to the timers alone: the close control, the area's own icon, Escape, and Timers.
  await page.getByRole('link', { name: 'Close History' }).click();
  await expect(region(page, 'History')).toHaveCount(0);

  await rail(page).getByRole('link', { name: 'Clients', exact: true }).click();
  await expect(region(page, 'Clients')).toBeVisible();
  await rail(page).getByRole('link', { name: 'Clients', exact: true }).click();
  await expect(region(page, 'Clients')).toHaveCount(0);

  await rail(page).getByRole('link', { name: 'Invoices', exact: true }).click();
  await expect(region(page, 'Invoices')).toBeVisible();
  await page.locator('#main').focus();
  await page.keyboard.press('Escape');
  await expect(region(page, 'Invoices')).toHaveCount(0);

  // Settings is a page like the others, not a dialog over them.
  await rail(page).getByRole('link', { name: /^Settings/ }).click();
  await expect(region(page, 'Settings')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await rail(page).getByRole('link', { name: /^Timers/ }).click();
  await expect(region(page, 'Settings')).toHaveCount(0);
  await expect(region(page, 'Timers')).toBeVisible();
});

test('the divider between the timers and an area moves with the keyboard and the mouse, and is remembered', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, '/history');
  const timers = region(page, 'Timers');
  const divider = page.getByRole('separator', { name: 'Width of the timers' });
  const width = async (): Promise<number> => Math.round((await timers.boundingBox())!.width);

  const start = await width();
  await divider.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(width).toBe(start + 32);

  // Dragging: the timers follow the pointer.
  const box = (await divider.boundingBox())!;
  await page.mouse.move(box.x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect.poll(width).toBe(start + 92);

  // Escape in the middle of a drag puts the divider back and leaves History open.
  const again = (await divider.boundingBox())!;
  await page.mouse.move(again.x + 2, again.y + 200);
  await page.mouse.down();
  await page.mouse.move(again.x + 120, again.y + 200, { steps: 3 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(region(page, 'History')).toBeVisible();
  await expect.poll(width).toBe(start + 92);
  await expect(page.locator('.app')).not.toHaveAttribute('data-dragging');

  // Neither side can be squeezed away.
  await divider.focus();
  await page.keyboard.press('Home');
  await expect.poll(width).toBe(320);
  await page.keyboard.press('End');
  const widest = await width();
  expect((await region(page, 'History').boundingBox())!.width).toBeGreaterThanOrEqual(416);

  // The chosen width comes back after a reload.
  await page.reload();
  await expect(region(page, 'History')).toBeVisible();
  await expect.poll(width).toBe(widest);
});

test('in a narrow window an area covers the timers, and Timers brings them back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  await startTimer(page, 'Marsh & Reed');
  await expect(region(page, 'Timers')).toBeVisible();

  // The names are printed under the icons: there is no hover on a phone.
  await expect(rail(page).getByText('History', { exact: true })).toBeVisible();
  await rail(page).getByRole('link', { name: 'History', exact: true }).click();
  await expect(region(page, 'History')).toBeVisible();
  await expect(region(page, 'Timers')).toBeHidden();

  await rail(page).getByRole('link', { name: 'Timers, 1 active' }).click();
  await expect(region(page, 'Timers')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause Marsh & Reed' })).toBeVisible();
});
