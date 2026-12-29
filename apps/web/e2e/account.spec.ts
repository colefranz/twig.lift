import { expect, test } from '@playwright/test';
import {
  openAsUser,
  openBackupSection,
  putStoredAccount,
  readStoredAccounts,
  TEST_USER,
} from './support';

test('renames the account and keeps it after reload', async ({ page }) => {
  await openAsUser(page);
  await page.goto('./account/');
  const initialAccounts = await readStoredAccounts(page);
  expect(initialAccounts).toHaveLength(1);
  const accountId = initialAccounts[0]!.id;

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Renamed User');
  await page.getByRole('button', { name: 'Save name' }).click();

  await expect(
    page.getByRole('button', { name: 'Account for Renamed User' }),
  ).toBeVisible();

  const renamedAccounts = await readStoredAccounts(page);
  expect(renamedAccounts).toEqual([
    expect.objectContaining({
      id: accountId,
      name: 'Renamed User',
      nameKey: 'renamed user',
      deletedAt: null,
    }),
  ]);

  await page.reload();

  await expect(
    page.getByRole('textbox', { name: 'Name', exact: true }),
  ).toHaveValue('Renamed User');
  expect(await readStoredAccounts(page)).toEqual(renamedAccounts);
});

test('shows a friendly error when renaming to an existing account name', async ({
  page,
}) => {
  await openAsUser(page, './account/');
  const now = new Date().toISOString();
  await putStoredAccount(page, {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Other User',
    nameKey: 'other user',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('other user');
  await page.getByRole('button', { name: 'Save name' }).click();

  await expect(
    page.getByText('An account named "other user" already exists.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: `Account for ${TEST_USER}` }),
  ).toBeVisible();
  expect(await readStoredAccounts(page)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ name: TEST_USER, nameKey: 'e2e user' }),
      expect.objectContaining({ name: 'Other User', nameKey: 'other user' }),
    ]),
  );
});

test('opens one backup accordion at a time', async ({ page }) => {
  await openAsUser(page, './account/');

  const portable = page.getByRole('button', { name: /Portable file/ });
  const transfer = page.getByRole('button', { name: /^Transfer code/ });

  await expect(portable).toHaveAttribute('aria-expanded', 'false');
  await expect(transfer).toHaveAttribute('aria-expanded', 'false');

  await portable.click();
  await expect(portable).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();

  await transfer.click();
  await expect(transfer).toHaveAttribute('aria-expanded', 'true');
  await expect(portable).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Copy transfer code' }),
  ).toBeVisible();
});

test('shows backup controls on the account page only', async ({ page }) => {
  await openAsUser(page, './account/');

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

  await page.goto('./home/');
  await expect(page.getByRole('button', { name: 'Export backup' })).toHaveCount(
    0,
  );
});

test('shows install guidance on the account page', async ({ page }) => {
  await openAsUser(page, './account/');

  await expect(
    page.getByRole('heading', { name: 'Install app' }),
  ).toBeVisible();
});

test('signs out from the account card and returns to the landing', async ({
  page,
}) => {
  await openAsUser(page, './account/');
  const accountsBeforeSignOut = await readStoredAccounts(page);
  expect(accountsBeforeSignOut).toHaveLength(1);

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/account\/?$/);

  await page.reload();
  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  expect(await readStoredAccounts(page)).toEqual(accountsBeforeSignOut);
});

test('signs out from the account menu and returns to the landing', async ({
  page,
}) => {
  await openAsUser(page, './account/');

  await page.getByRole('button', { name: `Account for ${TEST_USER}` }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/\/account\/?$/);
});
