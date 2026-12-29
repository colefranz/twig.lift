import type { Page } from '@playwright/test';
import { ACCOUNT_KEY } from '../src/core/identity/identity';
import {
  ACCOUNTS_STORE,
  DATABASE_NAME,
} from '../src/core/storage/indexed-db/database';

export const TEST_USER = 'E2E User';

export interface StoredAccountRecord {
  readonly id: string;
  readonly name: string;
  readonly nameKey: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

export async function seedUser(page: Page, name = TEST_USER): Promise<void> {
  await page.goto('./');
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: ACCOUNT_KEY,
    value: name,
  });
}

export async function openAsUser(
  page: Page,
  path = './home/',
  name = TEST_USER,
): Promise<void> {
  await seedUser(page, name);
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

export async function readStoredAccounts(
  page: Page,
): Promise<StoredAccountRecord[]> {
  await waitForAppReady(page);
  return page.evaluate(
    async ({ databaseName, storeName }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<StoredAccountRecord[]>((resolve, reject) => {
          const transaction = database.transaction(storeName, 'readonly');
          const request = transaction.objectStore(storeName).getAll();
          request.onsuccess = () =>
            resolve(request.result as StoredAccountRecord[]);
          request.onerror = () => reject(request.error);
        });
      } finally {
        database.close();
      }
    },
    { databaseName: DATABASE_NAME, storeName: ACCOUNTS_STORE },
  );
}

export async function putStoredAccount(
  page: Page,
  account: StoredAccountRecord,
): Promise<void> {
  await waitForAppReady(page);
  await page.evaluate(
    async ({ databaseName, storeName, record }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(storeName, 'readwrite');
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
          transaction.objectStore(storeName).put(record);
        });
      } finally {
        database.close();
      }
    },
    { databaseName: DATABASE_NAME, storeName: ACCOUNTS_STORE, record: account },
  );
}
