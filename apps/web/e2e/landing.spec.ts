import { expect, test } from '@playwright/test';
import { STARTED_KEY } from '../src/core/identity/identity';
import { openStarted, seedStarted } from './support';

test('shows the opening page without app navigation when unstarted', async ({
  page,
}) => {
  await page.goto('./');

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveCount(0);
});

test('starts the app from Get started and opens home', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Get started' }).click();

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
  const started = await page.evaluate(
    (key) => localStorage.getItem(key),
    STARTED_KEY,
  );
  expect(started).not.toBeNull();
});

test('redirects a started visitor from / to /home', async ({ page }) => {
  await openStarted(page, './');

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
});

test('redirects an unstarted visitor from /home to the opening page', async ({
  page,
}) => {
  await page.goto('./home/');

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('opens the opening page from the toolbar app name and returns to the app', async ({
  page,
}) => {
  await openStarted(page);
  await page.getByRole('link', { name: 'twig.lift' }).click();

  await expect(page).toHaveURL(/\/info\/?$/);
  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);

  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
});

test('shows the opening page at /info for an unstarted visitor', async ({
  page,
}) => {
  await page.goto('./info/');

  await expect(
    page.getByRole('heading', {
      name: 'Welcome to twig.lift',
      level: 1,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
});

test('keeps the started flag when visiting /info', async ({ page }) => {
  await seedStarted(page);
  await page.goto('./info/');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  const started = await page.evaluate(
    (key) => localStorage.getItem(key),
    STARTED_KEY,
  );
  expect(started).not.toBeNull();
});
