import { expect, test } from '@playwright/test';
import { addClient, openApp } from './helpers';

test('a rate is changed in the list, with Undo, and a project is added under its client', async ({ page }) => {
  await openApp(page);
  await addClient(page, 'Quill Works', '60');
  const clients = page.getByRole('region', { name: 'Clients', exact: true });

  // Click the figure, type, Enter.
  await clients.getByRole('button', { name: /^Hourly rate for Quill Works/ }).click();
  const rate = clients.getByRole('textbox', { name: 'Hourly rate for Quill Works' });
  await rate.fill('75');
  await rate.press('Enter');
  await expect(clients.getByRole('button', { name: /^Hourly rate for Quill Works: 75\.00/ })).toBeVisible();

  // Something that is not an amount is refused where it was typed, and nothing is stored.
  await clients.getByRole('button', { name: /^Hourly rate for Quill Works/ }).click();
  await rate.fill('lots');
  await rate.press('Enter');
  await expect(clients.getByRole('alert')).toContainText('Enter an amount');
  await rate.press('Escape');
  await expect(clients.getByRole('button', { name: /^Hourly rate for Quill Works: 75\.00/ })).toBeVisible();

  // Undo takes the change back.
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(clients.getByRole('button', { name: /^Hourly rate for Quill Works: 60\.00/ })).toBeVisible();

  // A project is typed under its client; Enter keeps the field open for the next one.
  await clients.getByRole('button', { name: 'Add a project to Quill Works' }).click();
  const project = clients.getByRole('textbox', { name: 'New project for Quill Works' });
  await project.fill('Brand guide');
  await project.press('Enter');
  await project.fill('Website');
  await project.press('Enter');
  await project.press('Escape');
  const list = clients.getByRole('list', { name: 'Projects for Quill Works' });
  await expect(list.getByRole('button', { name: /^Brand guide, client rate/ })).toBeVisible();
  await expect(list.getByRole('button', { name: /^Website, client rate/ })).toBeVisible();

  // It survives a reload: there is no unsaved state.
  await page.reload();
  await expect(page.getByRole('list', { name: 'Projects for Quill Works' }).getByRole('button', { name: /^Website/ })).toBeVisible();
});
