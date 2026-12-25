import { expect, test } from '@playwright/test';
import { ACCOUNT_KEY } from '../src/core/identity/identity';
import {
  V1_GYM_FIXTURE,
  V1_SCHEMA_FIXTURE,
} from '../src/core/storage/indexed-db/v1-fixture';
import { readStoredAccounts, TEST_USER } from './support';

test('upgrades a seeded v1 database to v2 while preserving gym records', async ({
  page,
}) => {
  await page.goto('./manifest.webmanifest');
  await page.evaluate(
    async ({
      databaseName,
      version,
      stores,
      contents,
      accountKey,
      userName,
    }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName, version);
        request.onupgradeneeded = () => {
          const upgraded = request.result;
          for (const store of stores) {
            const objectStore = upgraded.createObjectStore(store.name, {
              keyPath: store.keyPath,
            });
            for (const index of store.indexes) {
              objectStore.createIndex(index.name, index.keyPath, {
                unique: index.unique,
              });
            }
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(
            ['exercises', 'workoutTemplates', 'workoutSessions'],
            'readwrite',
          );
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          for (const exercise of contents.exercises) {
            transaction.objectStore('exercises').put(exercise);
          }
          for (const template of contents.workoutTemplates) {
            transaction.objectStore('workoutTemplates').put(template);
          }
          for (const session of contents.workoutSessions) {
            transaction.objectStore('workoutSessions').put(session);
          }
        });
        localStorage.setItem(accountKey, userName);
      } finally {
        database.close();
      }
    },
    {
      databaseName: V1_SCHEMA_FIXTURE.databaseName,
      version: V1_SCHEMA_FIXTURE.version,
      stores: V1_SCHEMA_FIXTURE.stores,
      contents: V1_GYM_FIXTURE,
      accountKey: ACCOUNT_KEY,
      userName: TEST_USER,
    },
  );

  await page.goto('./home/');

  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('article', { name: 'Fixture Push' }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toContainText('Fixture Push');

  const accounts = await readStoredAccounts(page);
  expect(accounts).toEqual([
    expect.objectContaining({ name: TEST_USER, nameKey: 'e2e user' }),
  ]);

  const stored = await page.evaluate(async (databaseName) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(databaseName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<{
        stores: string[];
        exerciseIds: string[];
        templateIds: string[];
        sessionIds: string[];
      }>((resolve, reject) => {
        const transaction = database.transaction(
          ['exercises', 'workoutTemplates', 'workoutSessions'],
          'readonly',
        );
        const result = {
          stores: [...database.objectStoreNames].sort(),
          exerciseIds: [] as string[],
          templateIds: [] as string[],
          sessionIds: [] as string[],
        };
        const exercises = transaction.objectStore('exercises').getAll();
        exercises.onsuccess = () => {
          result.exerciseIds = (exercises.result as { id: string }[]).map(
            (record) => record.id,
          );
        };
        const templates = transaction.objectStore('workoutTemplates').getAll();
        templates.onsuccess = () => {
          result.templateIds = (templates.result as { id: string }[]).map(
            (record) => record.id,
          );
        };
        const sessions = transaction.objectStore('workoutSessions').getAll();
        sessions.onsuccess = () => {
          result.sessionIds = (sessions.result as { id: string }[]).map(
            (record) => record.id,
          );
        };
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }, V1_SCHEMA_FIXTURE.databaseName);

  expect(stored.stores).toEqual([
    'accounts',
    'exercises',
    'workoutSessions',
    'workoutTemplates',
  ]);
  expect(stored.exerciseIds).toEqual(
    expect.arrayContaining(
      V1_GYM_FIXTURE.exercises.map((exercise) => exercise.id),
    ),
  );
  expect(stored.templateIds).toEqual(
    expect.arrayContaining(
      V1_GYM_FIXTURE.workoutTemplates.map((template) => template.id),
    ),
  );
  expect(stored.sessionIds).toEqual(
    expect.arrayContaining(
      V1_GYM_FIXTURE.workoutSessions.map((session) => session.id),
    ),
  );
});
