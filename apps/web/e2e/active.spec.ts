import { expect, test, type Page } from '@playwright/test';
import {
  DATABASE_NAME,
  WORKOUT_SESSIONS_STORE,
} from '../src/core/storage/indexed-db/database';
import { openStarted } from './support';

const EXERCISE_BENCH_ID = '11111111-1111-4111-8111-111111111111';
const EXERCISE_SQUAT_ID = '22222222-2222-4222-8222-222222222222';
const EXERCISE_ROW_ID = '33333333-3333-4333-8333-333333333333';
const PUSH_TEMPLATE_ID = '44444444-4444-4444-8444-444444444444';
const PULL_TEMPLATE_ID = '55555555-5555-4555-8555-555555555555';
const ACTIVE_SESSION_ID = '66666666-6666-4666-8666-666666666666';
const BENCH_ENTRY_ID = '77777777-7777-4777-8777-777777777777';
const SQUAT_ENTRY_ID = '88888888-8888-4888-8888-888888888888';
const BENCH_SET_ID = '99999999-9999-4999-8999-999999999999';
const SQUAT_SET_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const COMPLETED_SESSION_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const COMPLETED_BENCH_ENTRY_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const COMPLETED_BENCH_SET_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

interface StoredSessionSummary {
  readonly id: string;
  readonly status: string;
  readonly name: string;
  readonly exercises: ReadonlyArray<{
    readonly exerciseId: string;
    readonly sets: ReadonlyArray<{
      readonly weight: number | null;
      readonly reps: number | null;
      readonly parentSetId: string | null;
    }>;
  }>;
}

function buildSnapshot(options: { active?: boolean; history?: boolean } = {}) {
  const now = Date.now();
  const minutesAgo = (minutes: number) =>
    new Date(now - minutes * 60_000).toISOString();
  const templateCreatedAt = minutesAgo(3 * 24 * 60);
  const pullCreatedAt = minutesAgo(2 * 24 * 60);
  const startedAt = minutesAgo(5);
  const historyStartedAt = minutesAgo(24 * 60);
  const historyCompletedAt = minutesAgo(23 * 60);
  const completedSessions = options.history
    ? [
        {
          id: COMPLETED_SESSION_ID,
          templateId: PUSH_TEMPLATE_ID,
          name: 'Push Day',
          status: 'completed',
          startedAt: historyStartedAt,
          completedAt: historyCompletedAt,
          updatedAt: historyCompletedAt,
          exercises: [
            {
              id: COMPLETED_BENCH_ENTRY_ID,
              exerciseId: EXERCISE_BENCH_ID,
              sets: [
                {
                  id: COMPLETED_BENCH_SET_ID,
                  weight: 135,
                  reps: 8,
                  parentSetId: null,
                },
              ],
            },
          ],
        },
      ]
    : [];
  const workoutSessions =
    options.active === false
      ? completedSessions
      : [
          ...completedSessions,
          {
            id: ACTIVE_SESSION_ID,
            templateId: PUSH_TEMPLATE_ID,
            name: 'Push Day',
            status: 'active',
            startedAt,
            completedAt: null,
            updatedAt: startedAt,
            exercises: [
              {
                id: BENCH_ENTRY_ID,
                exerciseId: EXERCISE_BENCH_ID,
                sets: [
                  {
                    id: BENCH_SET_ID,
                    weight: null,
                    reps: null,
                    parentSetId: null,
                  },
                ],
              },
              {
                id: SQUAT_ENTRY_ID,
                exerciseId: EXERCISE_SQUAT_ID,
                sets: [
                  {
                    id: SQUAT_SET_ID,
                    weight: null,
                    reps: null,
                    parentSetId: null,
                  },
                ],
              },
            ],
          },
        ];

  return {
    version: 1,
    exportedAt: minutesAgo(1),
    exercises: [
      {
        id: EXERCISE_BENCH_ID,
        name: 'Bench Press',
        nameKey: 'bench press',
        isCustom: true,
        createdAt: templateCreatedAt,
        updatedAt: templateCreatedAt,
      },
      {
        id: EXERCISE_SQUAT_ID,
        name: 'Squat',
        nameKey: 'squat',
        isCustom: true,
        createdAt: templateCreatedAt,
        updatedAt: templateCreatedAt,
      },
      {
        id: EXERCISE_ROW_ID,
        name: 'Barbell Row',
        nameKey: 'barbell row',
        isCustom: true,
        createdAt: templateCreatedAt,
        updatedAt: templateCreatedAt,
      },
    ],
    workoutTemplates: [
      {
        id: PUSH_TEMPLATE_ID,
        name: 'Push Day',
        exerciseIds: [EXERCISE_BENCH_ID, EXERCISE_SQUAT_ID],
        createdAt: templateCreatedAt,
        updatedAt: templateCreatedAt,
        deletedAt: null,
      },
      {
        id: PULL_TEMPLATE_ID,
        name: 'Pull Day',
        exerciseIds: [EXERCISE_ROW_ID],
        createdAt: pullCreatedAt,
        updatedAt: pullCreatedAt,
        deletedAt: null,
      },
    ],
    workoutSessions,
  };
}

function exerciseToggle(page: Page, name: string) {
  return article(page, name)
    .getByRole('heading', { level: 2 })
    .getByRole('button');
}

function article(page: Page, name: string) {
  return page.getByRole('article', { name });
}

function option(page: Page, name: string | RegExp) {
  return page.getByRole('option', { name, exact: typeof name === 'string' });
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function removeExercise(page: Page, name: string): Promise<void> {
  await button(page, `Actions for ${name}`).click();
  await page.getByRole('menuitem', { name: 'Remove', exact: true }).click();
}

function setInput(page: Page, label: string) {
  return page.getByLabel(label);
}

async function expectActiveHeading(page: Page, name: string) {
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

async function importSnapshot(page: Page, snapshot: unknown): Promise<void> {
  await page.getByLabel('Import backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(snapshot)),
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Backup restored.')).toBeVisible();
}

async function openActive(page: Page, snapshot: unknown): Promise<void> {
  await openStarted(page, './settings/');
  await importSnapshot(page, snapshot);
  await page.goto('./active/');
}

async function readSessions(page: Page): Promise<StoredSessionSummary[]> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('twig-lift-db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<StoredSessionSummary[]>((resolve, reject) => {
        const tx = database.transaction('workoutSessions', 'readonly');
        const request = tx.objectStore('workoutSessions').getAll();
        request.onsuccess = () =>
          resolve(request.result as StoredSessionSummary[]);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  });
}

async function readStoredTemplateExerciseIds(
  page: Page,
  templateId: string,
): Promise<string[]> {
  return page.evaluate(async (id) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('twig-lift-db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const tx = database.transaction('workoutTemplates', 'readonly');
        const request = tx.objectStore('workoutTemplates').get(id);
        request.onsuccess = () => {
          const template = request.result as
            { exerciseIds: string[] } | undefined;
          resolve(template?.exerciseIds ?? []);
        };
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  }, templateId);
}

function exerciseOrder(page: Page) {
  return page
    .getByRole('article')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('aria-label') ?? ''),
    );
}

interface MutableStoredSession {
  id: string;
  exercises: Array<{ sets: Array<{ id: string }> }>;
}

async function deleteStoredActiveSession(page: Page): Promise<void> {
  await page.evaluate(
    async ({ databaseName, storeName, sessionId }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = database.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).delete(sessionId);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      } finally {
        database.close();
      }
    },
    {
      databaseName: DATABASE_NAME,
      storeName: WORKOUT_SESSIONS_STORE,
      sessionId: ACTIVE_SESSION_ID,
    },
  );
}

async function replaceStoredSetId(
  page: Page,
  sessionId: string,
  fromSetId: string,
  toSetId: string,
): Promise<void> {
  await page.evaluate(
    async ({ databaseName, storeName, sessionId, fromSetId, toSetId }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = database.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const request = store.get(sessionId);
          request.onsuccess = () => {
            const session = request.result as MutableStoredSession | undefined;
            if (!session) {
              reject(new Error('Active session not found.'));
              return;
            }
            for (const exercise of session.exercises) {
              for (const set of exercise.sets) {
                if (set.id === fromSetId) {
                  set.id = toSetId;
                }
              }
            }
            store.put(session);
          };
          request.onerror = () => reject(request.error);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      } finally {
        database.close();
      }
    },
    {
      databaseName: DATABASE_NAME,
      storeName: WORKOUT_SESSIONS_STORE,
      sessionId,
      fromSetId,
      toSetId,
    },
  );
}

test('logs sets, auto-appends with focus retained, and persists after reload', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');
  await expect(
    page.getByRole('link', { name: 'Back to workouts' }),
  ).toHaveAttribute('href', /\/home\/?$/);

  const benchToggle = exerciseToggle(page, 'Bench Press');
  const squatToggle = exerciseToggle(page, 'Squat');
  await expect(benchToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(squatToggle).toHaveAttribute('aria-expanded', 'true');

  const weight = setInput(page, 'Bench Press set 1 weight');
  const reps = setInput(page, 'Bench Press set 1 reps');
  await weight.fill('135');
  await expect(setInput(page, 'Bench Press set 2 weight')).toHaveCount(0);
  await expect(weight).toBeFocused();
  await expect(weight).toHaveValue('135');

  await weight.press('Enter');
  await expect(reps).toBeFocused();
  await reps.fill('8');
  await expect(reps).toBeFocused();
  await expect(reps).toHaveValue('8');
  await reps.press('Enter');
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeVisible();
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeFocused();
  await expect(button(page, 'Add drop set to Bench Press set 1')).toBeEnabled();
  await expect(button(page, 'Remove Bench Press set 1')).toBeVisible();

  const completedCheck = article(page, 'Bench Press').getByRole('img', {
    name: 'At least 3 sets logged',
  });
  await expect(completedCheck).toHaveCount(0);

  await page.reload();
  await expectActiveHeading(page, 'Push Day');
  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveValue('135');
  await expect(setInput(page, 'Bench Press set 1 reps')).toHaveValue('8');
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeVisible();
  await expect(completedCheck).toHaveCount(0);

  await setInput(page, 'Bench Press set 2 weight').fill('140');
  await setInput(page, 'Bench Press set 2 reps').fill('8');
  await expect(setInput(page, 'Bench Press set 3 weight')).toBeVisible();
  await expect(completedCheck).toHaveCount(0);
  await setInput(page, 'Bench Press set 3 weight').fill('145');
  await setInput(page, 'Bench Press set 3 reps').fill('8');
  await expect(setInput(page, 'Bench Press set 4 weight')).toBeVisible();
  await expect(completedCheck).toBeVisible();
});

test('switches tracking type from the card menu and auto-appends in the new format', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  const trackingButton = article(page, 'Bench Press').getByRole('button', {
    name: 'Tracking type for Bench Press',
  });
  await expect(trackingButton).toBeVisible();
  await trackingButton.click();
  await page.getByRole('menuitem', { name: 'Reps only', exact: true }).click();

  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveCount(0);
  const reps = setInput(page, 'Bench Press set 1 reps');
  await reps.fill('12');
  await expect(setInput(page, 'Bench Press set 2 reps')).toBeVisible();
  await reps.press('Enter');
  await expect(setInput(page, 'Bench Press set 2 reps')).toBeFocused();

  await page.reload();
  await expect(setInput(page, 'Bench Press set 1 reps')).toHaveValue('12');
  await expect(setInput(page, 'Bench Press set 2 reps')).toBeVisible();
});

test('orders drops under their parent, deletes drops, and cascades working set deletion', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  const card = article(page, 'Bench Press');

  await setInput(page, 'Bench Press set 1 weight').fill('100');
  await expect(setInput(page, 'Bench Press set 2 weight')).toHaveCount(0);
  await setInput(page, 'Bench Press set 1 reps').fill('5');
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeVisible();

  await expect(button(page, 'Add drop set to Bench Press set 1')).toBeEnabled();
  await button(page, 'Add drop set to Bench Press set 1').click();
  await expect(setInput(page, 'Bench Press set 1 drop 1 weight')).toBeVisible();
  await setInput(page, 'Bench Press set 1 drop 1 weight').fill('80');
  await setInput(page, 'Bench Press set 1 drop 1 reps').fill('12');
  await expect(button(page, 'Add drop set to Bench Press set 1')).toBeEnabled();

  await button(page, 'Add drop set to Bench Press set 1').click();
  await expect(setInput(page, 'Bench Press set 1 drop 2 weight')).toBeVisible();
  const inputs = card.locator('input');
  const labels = await inputs.evaluateAll((nodes) => {
    return nodes.map((node) => node.getAttribute('aria-label'));
  });
  expect(labels).toEqual([
    'Bench Press set 1 weight',
    'Bench Press set 1 reps',
    'Bench Press set 1 drop 1 weight',
    'Bench Press set 1 drop 1 reps',
    'Bench Press set 1 drop 2 weight',
    'Bench Press set 1 drop 2 reps',
    'Bench Press set 2 weight',
    'Bench Press set 2 reps',
  ]);

  await setInput(page, 'Bench Press set 1 drop 2 weight').fill('40');
  await setInput(page, 'Bench Press set 1 drop 2 reps').fill('20');
  await expect(button(page, 'Add drop set to Bench Press set 1')).toBeEnabled();
  await button(page, 'Remove Bench Press set 1 drop 1').click();
  await expect(setInput(page, 'Bench Press set 1 drop 1 weight')).toHaveValue(
    '40',
  );
  await expect(setInput(page, 'Bench Press set 1 drop 2 weight')).toHaveCount(
    0,
  );
  await expect(
    button(page, 'Add drop set to Bench Press set 1 drop 1'),
  ).toBeDisabled();

  await setInput(page, 'Bench Press set 2 weight').fill('110');
  await expect(setInput(page, 'Bench Press set 3 weight')).toHaveCount(0);
  await setInput(page, 'Bench Press set 2 reps').fill('5');
  await expect(setInput(page, 'Bench Press set 3 weight')).toBeVisible();
  await expect(button(page, 'Add drop set to Bench Press set 2')).toBeEnabled();
  await button(page, 'Add drop set to Bench Press set 2').click();
  await expect(setInput(page, 'Bench Press set 2 drop 1 weight')).toBeVisible();
  await expect(
    button(page, 'Add drop set to Bench Press set 2 drop 1'),
  ).toBeDisabled();

  await button(page, 'Remove Bench Press set 2').click();
  await expect(setInput(page, 'Bench Press set 2 drop 1 weight')).toHaveCount(
    0,
  );
  await expect(setInput(page, 'Bench Press set 3 weight')).toHaveCount(0);
  await expect(setInput(page, 'Bench Press set 2 weight')).toHaveValue('100');
  await expect(button(page, 'Remove Bench Press set 2')).toBeDisabled();
  await expect(
    button(page, 'Add drop set to Bench Press set 2'),
  ).toBeDisabled();
});

test('keeps session exercise changes local and preserves them across Back and Resume', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');
  await expect(exerciseToggle(page, 'Bench Press')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(exerciseToggle(page, 'Squat')).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  const combobox = page.getByRole('combobox', {
    name: 'Add exercise to session',
  });
  await combobox.fill('bench');
  const addedBench = option(page, /^Bench Press Added$/);
  await expect(addedBench).toBeVisible();
  await expect(addedBench).toHaveAttribute('aria-disabled', 'true');

  await combobox.fill('Landmine Press');
  await option(page, 'Landmine Press (new item)').click();
  await expect(article(page, 'Landmine Press')).toBeVisible();
  await expect(exerciseToggle(page, 'Landmine Press')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(setInput(page, 'Landmine Press set 1 weight')).toBeVisible();

  await removeExercise(page, 'Bench Press');
  const confirmDialog = page.getByRole('dialog');
  await expect(confirmDialog).toBeVisible();
  await expect(
    confirmDialog.getByRole('heading', { name: 'Skip/replace this today?' }),
  ).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'Remove' }).click();
  await expect(confirmDialog).toBeHidden();
  await expect(article(page, 'Bench Press')).toHaveCount(0);
  await combobox.fill('bench');
  const benchOption = option(page, 'Bench Press');
  await expect(benchOption).toBeVisible();
  await expect(benchOption).not.toHaveAttribute('aria-disabled', 'true');
  await combobox.press('Escape');

  await page.getByRole('link', { name: 'Back to workouts' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  const pushCard = article(page, 'Push Day');
  await expect(pushCard).toContainText('2 exercises');
  const banner = page.getByRole('region', { name: 'Active workout' });
  await expect(banner).toContainText('Push Day');
  await banner.getByRole('link', { name: 'Resume' }).click();
  await expect(page).toHaveURL(/\/active\/?$/);
  await expectActiveHeading(page, 'Push Day');
  await expect(article(page, 'Bench Press')).toHaveCount(0);
  await expect(article(page, 'Landmine Press')).toBeVisible();
  await expect(exerciseToggle(page, 'Squat')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(exerciseToggle(page, 'Landmine Press')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('reorders exercises during a session without changing the workout', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  const combobox = page.getByRole('combobox', {
    name: 'Add exercise to session',
  });
  await combobox.fill('Landmine Press');
  await option(page, 'Landmine Press (new item)').click();
  await expect(article(page, 'Landmine Press')).toBeVisible();
  await expect
    .poll(() => exerciseOrder(page))
    .toEqual(['Bench Press', 'Squat', 'Landmine Press']);

  await button(page, 'Actions for Landmine Press').click();
  await page.getByRole('menuitem', { name: 'Move to top' }).click();
  await expect
    .poll(() => exerciseOrder(page))
    .toEqual(['Landmine Press', 'Bench Press', 'Squat']);
  await button(page, 'Actions for Landmine Press').click();
  await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: 'Move down' })).toBeEnabled();
  await page.keyboard.press('Escape');

  await button(page, 'Actions for Squat').click();
  await page.getByRole('menuitem', { name: 'Move up' }).click();
  await expect
    .poll(() => exerciseOrder(page))
    .toEqual(['Landmine Press', 'Squat', 'Bench Press']);

  await page.reload();
  await expectActiveHeading(page, 'Push Day');
  await expect
    .poll(() => exerciseOrder(page))
    .toEqual(['Landmine Press', 'Squat', 'Bench Press']);
  expect(await readStoredTemplateExerciseIds(page, PUSH_TEMPLATE_ID)).toEqual([
    EXERCISE_BENCH_ID,
    EXERCISE_SQUAT_ID,
  ]);
});

test('finishes the workout, cleans up rows, and shows last performance next time', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await setInput(page, 'Bench Press set 1 weight').fill('135');
  await expect(setInput(page, 'Bench Press set 2 weight')).toHaveCount(0);
  await setInput(page, 'Bench Press set 1 reps').fill('8');
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeVisible();
  await expect(button(page, 'Add drop set to Bench Press set 1')).toBeEnabled();
  await button(page, 'Add drop set to Bench Press set 1').click();
  await expect(setInput(page, 'Bench Press set 1 drop 1 weight')).toBeVisible();

  await button(page, 'Finish').click();
  await expect(page).toHaveURL(/\/finish\/?\?id=/);
  await expect(
    page.getByRole('heading', { name: 'You did it!', exact: true }),
  ).toBeVisible();
  const recap = page.getByRole('region', { name: 'Workout summary' });
  await expect(recap).toContainText('1,080');
  await expect(recap).toContainText('Reps');
  await page.getByRole('link', { name: 'Done', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(article(page, 'Push Day')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toHaveCount(0);

  const stored = await readSessions(page);
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ status: 'completed', name: 'Push Day' });
  const bench = stored[0]?.exercises.find(
    (entry) => entry.exerciseId === EXERCISE_BENCH_ID,
  );
  expect(bench?.sets).toHaveLength(1);
  expect(bench?.sets[0]).toMatchObject({
    weight: 135,
    reps: 8,
    parentSetId: null,
  });
  const squat = stored[0]?.exercises.find(
    (entry) => entry.exerciseId === EXERCISE_SQUAT_ID,
  );
  expect(squat?.sets).toEqual([]);

  await article(page, 'Push Day')
    .getByRole('button', { name: 'Start' })
    .click();
  await expect(page).toHaveURL(/\/active\/?$/);
  await expectActiveHeading(page, 'Push Day');
  await expect(page.getByText('Last: 135×8')).toBeVisible();
});

test('prefills weight from history, commits it with reps, and survives reload', async ({
  page,
}) => {
  await openActive(page, buildSnapshot({ history: true }));
  await expectActiveHeading(page, 'Push Day');

  const weight = setInput(page, 'Bench Press set 1 weight');
  const reps = setInput(page, 'Bench Press set 1 reps');
  await expect(weight).toHaveValue('135');
  await reps.fill('8');
  await expect(setInput(page, 'Bench Press set 2 weight')).toBeVisible();
  await expect(weight).toHaveValue('135');

  const stored = await readSessions(page);
  const active = stored.find((session) => session.id === ACTIVE_SESSION_ID);
  const bench = active?.exercises.find(
    (entry) => entry.exerciseId === EXERCISE_BENCH_ID,
  );
  expect(bench?.sets).toHaveLength(2);
  expect(bench?.sets[0]).toMatchObject({ weight: 135, reps: 8 });
  expect(bench?.sets[1]).toMatchObject({ weight: null, reps: null });

  await page.reload();
  await expectActiveHeading(page, 'Push Day');
  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveValue('135');
  await expect(setInput(page, 'Bench Press set 1 reps')).toHaveValue('8');
  await expect(setInput(page, 'Bench Press set 2 weight')).toHaveValue('135');
});

test('clearing prefilled weight suppresses the suggestion', async ({
  page,
}) => {
  await openActive(page, buildSnapshot({ history: true }));
  await expectActiveHeading(page, 'Push Day');

  const weight = setInput(page, 'Bench Press set 1 weight');
  const reps = setInput(page, 'Bench Press set 1 reps');
  await expect(weight).toHaveValue('135');
  await weight.fill('');
  await expect(weight).toHaveValue('');
  await reps.fill('8');
  await expect(weight).toHaveValue('');

  await page.reload();
  await expectActiveHeading(page, 'Push Day');
  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveValue('');
  await expect(setInput(page, 'Bench Press set 1 reps')).toHaveValue('8');
});

test('commits prefilled weight and reps before finishing', async ({ page }) => {
  await openActive(page, buildSnapshot({ history: true }));
  await expectActiveHeading(page, 'Push Day');

  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveValue('135');
  await setInput(page, 'Bench Press set 1 reps').fill('8');
  await button(page, 'Finish').click();
  await expect(page).toHaveURL(/\/finish\/?\?id=/);
  await page.getByRole('link', { name: 'Done', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(article(page, 'Push Day')).toBeVisible();

  const stored = await readSessions(page);
  const finished = stored.find((session) => session.id === ACTIVE_SESSION_ID);
  expect(finished).toMatchObject({ status: 'completed', name: 'Push Day' });
  const bench = finished?.exercises.find(
    (entry) => entry.exerciseId === EXERCISE_BENCH_ID,
  );
  expect(bench?.sets).toHaveLength(1);
  expect(bench?.sets[0]).toMatchObject({
    weight: 135,
    reps: 8,
    parentSetId: null,
  });
});

test('shows a recoverable empty state when no session is active', async ({
  page,
}) => {
  await openStarted(page, './active/');
  await expect(page.getByText('No active workout.')).toBeVisible();
  const homeLink = page.getByRole('link', { name: 'Back to home' });
  await expect(homeLink).toHaveAttribute('href', /\/home\/?$/);
  await homeLink.click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
});

test('keeps filled set rows and actions usable on a narrow viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await setInput(page, 'Bench Press set 1 weight').fill('135');
  await setInput(page, 'Bench Press set 1 reps').fill('8');

  const addDrop = button(page, 'Add drop set to Bench Press set 1');
  const removeSet = button(page, 'Remove Bench Press set 1');
  await expect(addDrop).toBeEnabled();
  await expect(addDrop).toBeInViewport();
  await expect(removeSet).toBeInViewport();

  const rowCenters = await page.evaluate(() => {
    const centerY = (label: string) => {
      const element = document.querySelector(`input[aria-label="${label}"]`);
      const rect = element?.getBoundingClientRect();
      return rect ? rect.top + rect.height / 2 : null;
    };
    const buttonCenterY = (label: string) => {
      const element = document.querySelector(`button[aria-label="${label}"]`);
      const rect = element?.getBoundingClientRect();
      return rect ? rect.top + rect.height / 2 : null;
    };
    return {
      weight: centerY('Bench Press set 1 weight'),
      addDrop: buttonCenterY('Add drop set to Bench Press set 1'),
      removeSet: buttonCenterY('Remove Bench Press set 1'),
    };
  });
  expect(rowCenters.weight).not.toBeNull();
  expect(rowCenters.addDrop).not.toBeNull();
  expect(rowCenters.removeSet).not.toBeNull();
  expect(Math.abs(rowCenters.addDrop! - rowCenters.weight!)).toBeLessThan(4);
  expect(Math.abs(rowCenters.removeSet! - rowCenters.weight!)).toBeLessThan(4);

  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.clientWidth);

  await addDrop.click();
  await expect(setInput(page, 'Bench Press set 1 drop 1 weight')).toBeVisible();
  const removeDrop = button(page, 'Remove Bench Press set 1 drop 1');
  await expect(removeDrop).toBeInViewport();
  await removeDrop.click();
  await expect(setInput(page, 'Bench Press set 1 drop 1 weight')).toHaveCount(
    0,
  );
});

test('refetches the session and labels a missing set distinctly', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await replaceStoredSetId(
    page,
    ACTIVE_SESSION_ID,
    BENCH_SET_ID,
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  );

  await setInput(page, 'Bench Press set 1 weight').fill('135');
  await expect(
    page.getByText('That set is no longer available.'),
  ).toBeVisible();
  await expect(page.getByText('This workout is no longer active.')).toHaveCount(
    0,
  );
  await expectActiveHeading(page, 'Push Day');
  await expect(setInput(page, 'Bench Press set 1 weight')).toHaveValue('');
});

test('returns to the empty state when the active session disappears', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await deleteStoredActiveSession(page);
  await setInput(page, 'Bench Press set 1 weight').fill('135');

  await expect(page.getByText('No active workout.')).toBeVisible();
  await expect(article(page, 'Bench Press')).toHaveCount(0);
});

test('finishes once after a blur commit when Finish is double-clicked', async ({
  page,
}) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await setInput(page, 'Bench Press set 1 weight').fill('135');
  await button(page, 'Finish').dblclick();

  await expect(page).toHaveURL(/\/finish\/?\?id=/);
  await page.getByRole('link', { name: 'Done', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(article(page, 'Push Day')).toBeVisible();

  const stored = await readSessions(page);
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ status: 'completed', name: 'Push Day' });
  const bench = stored[0]?.exercises.find(
    (entry) => entry.exerciseId === EXERCISE_BENCH_ID,
  );
  expect(bench?.sets).toHaveLength(1);
  expect(bench?.sets[0]).toMatchObject({
    weight: 135,
    reps: null,
    parentSetId: null,
  });
});

test('shows personal records on the finish screen and workout detail', async ({
  page,
}) => {
  await openActive(page, buildSnapshot({ history: true }));
  await expectActiveHeading(page, 'Push Day');

  await setInput(page, 'Bench Press set 1 weight').fill('145');
  await setInput(page, 'Bench Press set 1 reps').fill('8');
  await button(page, 'Finish').click();
  await expect(page).toHaveURL(/\/finish\/?\?id=/);

  const finishRecap = page.getByRole('region', { name: 'Workout summary' });
  await expect(finishRecap).toContainText('New bests');
  await expect(finishRecap).toContainText('Bench Press · 145');

  await page.getByRole('link', { name: 'View workout', exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`.*/calendar/session/?\\?id=${ACTIVE_SESSION_ID}$`),
  );
  const detailRecap = page.getByRole('region', { name: 'Workout summary' });
  await expect(detailRecap).toContainText('1,160');
  await expect(detailRecap).toContainText('Bench Press · 145');
});

test('cancels the active workout after confirmation', async ({ page }) => {
  await openActive(page, buildSnapshot());
  await expectActiveHeading(page, 'Push Day');

  await setInput(page, 'Bench Press set 1 weight').fill('135');
  await button(page, 'Cancel').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Cancel this workout?');
  await dialog.getByRole('button', { name: 'Keep going' }).click();
  await expect(dialog).toBeHidden();
  await expectActiveHeading(page, 'Push Day');

  await button(page, 'Cancel').click();
  await dialog.getByRole('button', { name: 'Cancel workout' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toHaveCount(0);
  expect(await readSessions(page)).toEqual([]);
});
