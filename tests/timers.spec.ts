import { expect, test } from '@playwright/test';
import { goTo, historyRow, openApp, startTimer, timerRow } from './helpers';

const NINE = new Date('2026-03-10T09:00:00');

test('the first timer starts from an empty app with one typed name', async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole('heading', { name: 'Start your first timer' })).toBeVisible();

  await startTimer(page, 'Greyfriars Bakery', 'Menu boards');

  const row = timerRow(page, 'Greyfriars Bakery');
  await expect(row).toContainText('Menu boards');
  await expect(row.getByRole('button', { name: 'Pause Greyfriars Bakery' })).toBeVisible();

  await page.reload();
  await expect(timerRow(page, 'Greyfriars Bakery')).toContainText('Menu boards');
});

test('timers run side by side and each keeps its own time', async ({ page }) => {
  await page.clock.install({ time: NINE });
  await openApp(page);

  await startTimer(page, 'Alder Studio');
  await page.clock.fastForward('10:00');
  await startTimer(page, 'Birch & Co');

  // Starting the second timer did not stop the first.
  await expect(timerRow(page, 'Alder Studio').getByRole('button', { name: /^Pause/ })).toBeVisible();
  await expect(timerRow(page, 'Birch & Co').getByRole('button', { name: /^Pause/ })).toBeVisible();
  await expect(page).toHaveTitle(/^2 running/);

  await page.clock.fastForward('05:00');
  await expect(timerRow(page, 'Alder Studio')).toContainText('Running, 15 minutes');
  await expect(timerRow(page, 'Birch & Co')).toContainText('Running, 5 minutes');

  // Pausing one leaves the other running.
  await timerRow(page, 'Alder Studio').getByRole('button', { name: /^Pause/ }).click();
  await page.clock.fastForward('20:00');
  await expect(timerRow(page, 'Alder Studio')).toContainText('Paused, 15 minutes');
  await expect(timerRow(page, 'Birch & Co')).toContainText('Running, 25 minutes');

  await timerRow(page, 'Alder Studio').getByRole('button', { name: /^Resume/ }).click();
  await page.clock.fastForward('05:00');
  await expect(timerRow(page, 'Alder Studio')).toContainText('Running, 20 minutes');
  await expect(timerRow(page, 'Birch & Co')).toContainText('Running, 30 minutes');
});

test('elapsed time comes from saved timestamps, so sleep and reloads do not lose it', async ({ page }) => {
  await page.clock.install({ time: NINE });
  await openApp(page);
  await startTimer(page, 'Cedar Works');

  // A jump of hours with no ticks in between is what a sleeping laptop looks like to the page.
  await page.clock.fastForward('02:30:00');
  await expect(timerRow(page, 'Cedar Works')).toContainText('Running, 2 hours 30 minutes');

  await page.reload();
  await expect(timerRow(page, 'Cedar Works')).toContainText('Running, 2 hours 30 minutes');

  await page.clock.fastForward('30:00');
  await expect(timerRow(page, 'Cedar Works')).toContainText('Running, 3 hours');
});

test('a second tab sees the same timers and its changes', async ({ page, context }) => {
  const db = await openApp(page);
  await startTimer(page, 'Dogwood Press');

  const other = await context.newPage();
  await openApp(other, '/', db);
  await expect(timerRow(other, 'Dogwood Press')).toBeVisible();

  await timerRow(other, 'Dogwood Press').getByRole('button', { name: /^Pause/ }).click();
  await expect(timerRow(page, 'Dogwood Press').getByRole('button', { name: /^Resume/ })).toBeVisible();
});

test('stopping saves the time to History, and Undo brings the timer back', async ({ page }) => {
  await page.clock.install({ time: NINE });
  await openApp(page);
  await startTimer(page, 'Elm Street Dental', 'Booking form');
  await page.clock.fastForward('45:00');

  await timerRow(page, 'Elm Street Dental').getByRole('button', { name: /^Stop/ }).click();
  await expect(page.getByText(/Stopped Elm Street Dental\. 0:45 saved to History\./)).toBeVisible();
  await expect(timerRow(page, 'Elm Street Dental')).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(timerRow(page, 'Elm Street Dental').getByRole('button', { name: /^Pause/ })).toBeVisible();

  await page.clock.fastForward('15:00');
  await timerRow(page, 'Elm Street Dental').getByRole('button', { name: /^Stop/ }).click();
  await goTo(page, 'History');
  const entry = historyRow(page, 'Elm Street Dental');
  await expect(entry).toContainText('Booking form');
  // 45 minutes before the stop, 15 after the undo; the seconds between the two are counted as well.
  await expect(entry).toContainText(/1 hour( \d+ seconds?)?$/);
});

test('Pause all pauses every running timer and stops none', async ({ page }) => {
  await openApp(page);
  await startTimer(page, 'Fir Hill');
  await startTimer(page, 'Gorse Lane');
  await page.getByRole('button', { name: 'Pause all' }).click();
  await expect(timerRow(page, 'Fir Hill').getByRole('button', { name: /^Resume/ })).toBeVisible();
  await expect(timerRow(page, 'Gorse Lane').getByRole('button', { name: /^Resume/ })).toBeVisible();
  await expect(page).toHaveTitle(/^2 paused/);
});

test('Resume all brings paused timers back, and the label counts when only some are paused', async ({ page }) => {
  await openApp(page);
  await startTimer(page, 'Hazel Yard');
  // One timer alone offers neither control.
  await expect(page.getByRole('button', { name: /^(Pause|Resume) (all|\d+)$/ })).toHaveCount(0);
  await startTimer(page, 'Ivy Court');
  await startTimer(page, 'Juniper Row');

  await page.getByRole('button', { name: 'Pause all' }).click();
  await expect(page.getByRole('button', { name: 'Pause all' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Resume all' }).click();
  for (const name of ['Hazel Yard', 'Ivy Court', 'Juniper Row']) {
    await expect(timerRow(page, name).getByRole('button', { name: /^Pause/ })).toBeVisible();
  }
  await expect(page).toHaveTitle(/^3 running/);

  // Two of three paused: the control says how many it will resume.
  await timerRow(page, 'Hazel Yard').getByRole('button', { name: /^Pause/ }).click();
  await timerRow(page, 'Ivy Court').getByRole('button', { name: /^Pause/ }).click();
  await expect(page.getByRole('button', { name: 'Pause all' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Resume 2' }).click();
  await expect(page).toHaveTitle(/^3 running/);
});
