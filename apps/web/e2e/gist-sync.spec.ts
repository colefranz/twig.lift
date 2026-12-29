import { expect, test } from '@playwright/test';
import { FakeGistApi, TOKEN } from './fake-gist';
import { openBackupSection, openStarted } from './support';

test('connects to a Gist, pushes local changes, and merges on reopen', async ({
  page,
}) => {
  const api = new FakeGistApi();
  await api.install(page);
  await openStarted(page, './settings/');
  await openBackupSection(page, 'Automatic backup');

  await page.getByLabel('GitHub token').fill(TOKEN);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Status: Synced')).toBeVisible();
  await expect(page.getByLabel('GitHub token')).toHaveCount(0);
  expect(api.reads).toBe(1);
  expect(api.creates).toBe(1);
  expect(api.patches).toBe(0);

  await page.goto('./create/');
  await expect.poll(() => api.reads).toBe(2);
  await page.getByLabel('Workout Name').fill('Local Day');
  await page.getByLabel('Add Exercise').fill('Chest Press');
  await page.getByRole('option', { name: 'Chest Press', exact: true }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('article', { name: 'Local Day' })).toBeVisible();

  await expect.poll(() => api.patches).toBe(1);
  expect(api.writes).toBe(2);
  expect(api.reads).toBe(2);

  api.addRemoteTemplate('Remote Pull');
  await page.goto('./settings/');
  await expect.poll(() => api.reads).toBe(3);
  await openBackupSection(page, 'Automatic backup');
  await expect(page.getByText('Status: Synced')).toBeVisible();
  await page.goto('./home/');
  await expect.poll(() => api.reads).toBe(4);
  await expect(
    page.getByRole('article', { name: 'Remote Pull' }),
  ).toBeVisible();
  await expect(page.getByRole('article', { name: 'Local Day' })).toBeVisible();

  await page.waitForTimeout(600);
  expect(api.writes).toBe(2);
  expect(api.creates).toBe(1);
  expect(api.patches).toBe(1);
});
