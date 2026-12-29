import type { Page } from '@playwright/test';
import { STARTED_KEY } from '../src/core/identity/identity';

export async function seedStarted(page: Page): Promise<void> {
  await page.goto('./');
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: STARTED_KEY,
    value: new Date().toISOString(),
  });
}

export async function openStarted(page: Page, path = './home/'): Promise<void> {
  await seedStarted(page);
  await page.goto(path);
}

export async function openBackupSection(
  page: Page,
  title: string,
): Promise<void> {
  const toggle = page.getByRole('button', { name: new RegExp(`^${title}`) });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }
}

export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => document.querySelector('[role="status"][aria-busy="true"]') === null,
  );
}
