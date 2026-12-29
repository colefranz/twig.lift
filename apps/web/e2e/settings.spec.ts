import { expect, test } from '@playwright/test';
import { openBackupSection, openStarted } from './support';

test('opens settings from the primary navigation and shows backup controls', async ({
  page,
}) => {
  await openStarted(page);

  await page.getByRole('tab', { name: 'Settings' }).click();

  await expect(page).toHaveURL(/\/settings\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Settings', level: 1 }),
  ).toBeVisible();
  await openBackupSection(page, 'Automatic backup');
  await expect(page.getByLabel('GitHub token')).toBeVisible();
  await openBackupSection(page, 'Portable file');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Import backup' }),
  ).toBeVisible();
  await openBackupSection(page, 'Transfer code');
  await expect(
    page.getByRole('button', { name: 'Copy transfer code' }),
  ).toBeVisible();
});

test('shows backup controls on the settings page only', async ({ page }) => {
  await openStarted(page, './settings/');
  await openBackupSection(page, 'Portable file');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();

  await page.goto('./home/');
  await expect(page.getByRole('button', { name: 'Export backup' })).toHaveCount(
    0,
  );
});

test('shows install guidance on the settings page', async ({ page }) => {
  await openStarted(page, './settings/');

  await expect(
    page.getByRole('heading', { name: 'Install app' }),
  ).toBeVisible();
});

test('has no account menu or sign out control', async ({ page }) => {
  await openStarted(page, './settings/');

  await expect(page.getByRole('button', { name: /^Account for / })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
  await expect(
    page.getByRole('textbox', { name: 'Name', exact: true }),
  ).toHaveCount(0);
});

test('redirects an unstarted visitor from settings to the opening page', async ({
  page,
}) => {
  await page.goto('./settings/');

  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'Welcome to twig.lift', level: 1 }),
  ).toBeVisible();
});
