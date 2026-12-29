import { expect, test } from '@playwright/test';
import { STARTED_KEY } from '../src/core/identity/identity';

test('shows a recoverable storage error instead of redirecting guarded routes', async ({
  page,
}) => {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
      const original = window.indexedDB;
      let available = false;
      Object.defineProperty(window, 'indexedDB', {
        configurable: true,
        get() {
          return available ? original : undefined;
        },
      });
      (
        window as unknown as { __enableIndexedDb?: () => void }
      ).__enableIndexedDb = () => {
        available = true;
      };
    },
    { key: STARTED_KEY, value: new Date().toISOString() },
  );

  await page.goto('./home/');

  await expect(
    page.getByRole('heading', { name: 'Storage unavailable', level: 1 }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

  await page.evaluate(() => {
    (
      window as unknown as { __enableIndexedDb?: () => void }
    ).__enableIndexedDb?.();
  });
  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/home\/?$/);
});
