import { expect, test, type Page } from '@playwright/test';
import { openStarted } from './support';

const EXERCISE_BENCH_ID = '11111111-1111-4111-8111-111111111111';
const EXERCISE_SQUAT_ID = '22222222-2222-4222-8222-222222222222';
const PUSH_TEMPLATE_ID = '33333333-3333-4333-8333-333333333333';
const PULL_TEMPLATE_ID = '44444444-4444-4444-8444-444444444444';
const DELETED_TEMPLATE_ID = '55555555-5555-4555-8555-555555555555';

async function removeExercise(page: Page, name: string): Promise<void> {
  await page
    .getByRole('button', { name: `Actions for ${name}`, exact: true })
    .click();
  await page.getByRole('menuitem', { name: 'Remove', exact: true }).click();
}

function buildSnapshot() {
  const now = Date.now();
  const minutesAgo = (minutes: number) =>
    new Date(now - minutes * 60_000).toISOString();
  const pushCreatedAt = minutesAgo(3 * 24 * 60);
  const pullCreatedAt = minutesAgo(2 * 24 * 60);
  const deletedCreatedAt = minutesAgo(4 * 24 * 60);

  return {
    version: 1,
    exportedAt: minutesAgo(1),
    exercises: [
      {
        id: EXERCISE_BENCH_ID,
        name: 'Bench Press',
        nameKey: 'bench press',
        isCustom: true,
        createdAt: pushCreatedAt,
        updatedAt: pushCreatedAt,
      },
      {
        id: EXERCISE_SQUAT_ID,
        name: 'Squat',
        nameKey: 'squat',
        isCustom: true,
        createdAt: pushCreatedAt,
        updatedAt: pushCreatedAt,
      },
    ],
    workoutTemplates: [
      {
        id: DELETED_TEMPLATE_ID,
        name: 'Legacy Split',
        exerciseIds: [EXERCISE_BENCH_ID],
        createdAt: deletedCreatedAt,
        updatedAt: deletedCreatedAt,
        deletedAt: deletedCreatedAt,
      },
      {
        id: PUSH_TEMPLATE_ID,
        name: 'Push Day',
        exerciseIds: [EXERCISE_BENCH_ID, EXERCISE_SQUAT_ID],
        createdAt: pushCreatedAt,
        updatedAt: pushCreatedAt,
        deletedAt: null,
      },
      {
        id: PULL_TEMPLATE_ID,
        name: 'Pull Day',
        exerciseIds: [EXERCISE_SQUAT_ID],
        createdAt: pullCreatedAt,
        updatedAt: pullCreatedAt,
        deletedAt: null,
      },
    ],
    workoutSessions: [],
  };
}

function buildRestoredSnapshot() {
  const snapshot = buildSnapshot();
  return {
    ...snapshot,
    workoutTemplates: snapshot.workoutTemplates.map((template) =>
      template.id === PUSH_TEMPLATE_ID
        ? {
            ...template,
            name: 'Restored Push',
            exerciseIds: [EXERCISE_SQUAT_ID],
          }
        : template,
    ),
  };
}

function buildDeletedTemplateSnapshot() {
  const snapshot = buildSnapshot();
  const deletedAt = snapshot.exportedAt;
  return {
    ...snapshot,
    workoutTemplates: snapshot.workoutTemplates.map((template) =>
      template.id === PUSH_TEMPLATE_ID
        ? { ...template, deletedAt, updatedAt: deletedAt }
        : template,
    ),
  };
}

async function replaceSnapshot(page: Page, snapshot: unknown): Promise<void> {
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

async function importSnapshot(page: Page, snapshot: unknown): Promise<void> {
  await page.goto('./settings/');
  await replaceSnapshot(page, snapshot);
  await page.goto('./home/');
}

async function countExercisesNamed(page: Page, name: string): Promise<number> {
  return page.evaluate(async (targetName) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('twig-lift-db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const all = await new Promise<Array<{ name: string }>>(
      (resolve, reject) => {
        const transaction = db.transaction('exercises', 'readonly');
        const request = transaction.objectStore('exercises').getAll();
        request.onsuccess = () => {
          resolve(request.result as Array<{ name: string }>);
        };
        request.onerror = () => reject(request.error);
      },
    );
    db.close();
    return all.filter((entry) => entry.name === targetName).length;
  }, name);
}

test('creates a workout with fuzzy and custom exercises and persists after reload', async ({
  page,
}) => {
  await openStarted(page, './create/');
  const nameField = page.getByLabel('Workout Name');
  const addField = page.getByLabel('Add Exercise');
  const createButton = page.getByRole('button', { name: 'Create' });

  await expect(createButton).toBeDisabled();
  await nameField.fill('   ');
  await expect(page.getByText('Name is required.')).toBeVisible();
  await expect(page.getByText(/characters or fewer/)).toHaveCount(0);
  await nameField.fill('  Push Day  ');
  await expect(createButton).toBeDisabled();

  await addField.fill('chs prs');
  const chestOption = page.getByRole('option', {
    name: 'Chest Press',
    exact: true,
  });
  await expect(chestOption).toBeVisible();
  await chestOption.click();
  await expect(addField).toHaveValue('');
  await expect(page.getByText('Added Chest Press')).toBeVisible();
  const chestActions = page.getByRole('button', {
    name: 'Actions for Chest Press',
    exact: true,
  });
  await expect(chestActions).toBeVisible();
  await expect(chestActions).toHaveCSS('min-width', '44px');
  await expect(createButton).toBeEnabled();

  await addField.fill('Landmine Press');
  const newOption = page.getByRole('option', {
    name: 'Landmine Press (new item)',
    exact: true,
  });
  await expect(newOption).toBeVisible();
  await newOption.click();
  await expect(addField).toHaveValue('');
  await expect(page.getByText('2. Landmine Press')).toBeVisible();
  await expect(page.getByText('Added Landmine Press')).toBeVisible();

  await createButton.click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('article', { name: 'Push Day' })).toContainText(
    '2 exercises',
  );

  await page.reload();
  await expect(page.getByRole('article', { name: 'Push Day' })).toContainText(
    '2 exercises',
  );
});

test('auto-assigns unused colors and persists a manual color choice', async ({
  page,
}) => {
  await openStarted(page, './create/');
  const nameField = page.getByLabel('Workout Name');
  const addField = page.getByLabel('Add Exercise');

  await nameField.fill('Teal Day');
  await addField.fill('Chest Press');
  await page.getByRole('option', { name: 'Chest Press', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Rose color' })).toBeChecked();
  await page.getByRole('radio', { name: 'Teal color' }).check();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page
      .getByRole('article', { name: 'Teal Day' })
      .locator('[data-workout-color="teal"]'),
  ).toBeVisible();

  await page.goto('./create/');
  await nameField.fill('Rose Day');
  await addField.fill('Chest Press');
  await page.getByRole('option', { name: 'Chest Press', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Rose color' })).toBeChecked();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page
      .getByRole('article', { name: 'Rose Day' })
      .locator('[data-workout-color="rose"]'),
  ).toBeVisible();

  await page
    .getByRole('article', { name: 'Teal Day' })
    .getByRole('button', { name: 'Actions for Teal Day' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Teal color' })).toBeChecked();
});

test('sets exercise tracking type in the builder and persists after reload', async ({
  page,
}) => {
  await openStarted(page, './create/');
  const nameField = page.getByLabel('Workout Name');
  const addField = page.getByLabel('Add Exercise');
  await nameField.fill('Tracking Day');

  await addField.fill('Calf Raise');
  await page.getByRole('option', { name: 'Calf Raise', exact: true }).click();
  const calfTracking = page.getByRole('button', {
    name: 'Tracking type for Calf Raise',
  });
  await expect(calfTracking).toContainText('Weight & reps');
  await calfTracking.click();
  await page.getByRole('menuitem', { name: 'Time', exact: true }).click();
  await expect(calfTracking).toContainText('Time');

  await addField.fill('Landmine Press');
  await page
    .getByRole('option', { name: 'Landmine Press (new item)', exact: true })
    .click();
  const landmineTracking = page.getByRole('button', {
    name: 'Tracking type for Landmine Press',
  });
  await expect(landmineTracking).toContainText('Weight & reps');

  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await page.reload();

  const card = page.getByRole('article', { name: 'Tracking Day' });
  await card.getByRole('button', { name: 'Actions for Tracking Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Tracking type for Calf Raise' }),
  ).toContainText('Time');
  await expect(
    page.getByRole('button', { name: 'Tracking type for Landmine Press' }),
  ).toContainText('Weight & reps');
});

test('reuses exact exercise names and disables already-added options', async ({
  page,
}) => {
  await openStarted(page, './create/');
  const addField = page.getByLabel('Add Exercise');

  await addField.fill('Landmine Press');
  await page
    .getByRole('option', {
      name: 'Landmine Press (new item)',
      exact: true,
    })
    .click();
  const landmineActions = page.getByRole('button', {
    name: 'Actions for Landmine Press',
    exact: true,
  });
  await expect(landmineActions).toBeVisible();
  await expect(page.getByText('Added Landmine Press')).toBeVisible();

  await removeExercise(page, 'Landmine Press');
  await expect(page.getByText('Added Landmine Press')).toHaveCount(0);
  await addField.fill('Landmine Press');
  const existingLandmine = page.getByRole('option', {
    name: 'Landmine Press',
    exact: true,
  });
  await expect(existingLandmine).toBeVisible();
  await expect(existingLandmine).not.toHaveAttribute('aria-disabled', 'true');
  await existingLandmine.click();
  await expect(landmineActions).toBeVisible();
  await expect(page.getByText('Added Landmine Press')).toBeVisible();

  await addField.fill('chest');
  await page.getByRole('option', { name: 'Chest Press', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Actions for Chest Press', exact: true }),
  ).toBeVisible();

  await addField.fill('chest');
  const addedChest = page.getByRole('option', {
    name: /^Chest Press Added$/,
  });
  await expect(addedChest).toBeVisible();
  await expect(addedChest).toHaveAttribute('aria-disabled', 'true');
  await expect(
    page.getByRole('button', { name: 'Actions for Chest Press', exact: true }),
  ).toHaveCount(1);

  await removeExercise(page, 'Landmine Press');
  await addField.fill('  LANDMINE   press ');
  await expect(page.getByText(/new item/)).toHaveCount(0);
  const existing = page.getByRole('option', {
    name: 'Landmine Press',
    exact: true,
  });
  await expect(existing).toBeVisible();
  await expect(existing).not.toHaveAttribute('aria-disabled', 'true');
  await existing.click();
  await expect(
    page.getByRole('button', {
      name: 'Actions for Landmine Press',
      exact: true,
    }),
  ).toBeVisible();
  expect(await countExercisesNamed(page, 'Landmine Press')).toBe(1);
});

test('edits, discards draft changes on back, and duplicates without changing the original', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page).toHaveURL(
    /\/edit\/?\?id=33333333-3333-4333-8333-333333333333$/,
  );

  const nameField = page.getByLabel('Workout Name');
  await expect(nameField).toHaveValue('Push Day');
  await expect(page.getByText('1. Bench Press')).toBeVisible();
  await expect(page.getByText('2. Squat')).toBeVisible();

  await nameField.fill('Push Updated');
  await removeExercise(page, 'Squat');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  const updatedCard = page.getByRole('article', { name: 'Push Updated' });
  await expect(updatedCard).toContainText('1 exercise');
  await expect(page.getByRole('article', { name: 'Push Day' })).toHaveCount(0);

  await updatedCard
    .getByRole('button', { name: 'Actions for Push Updated' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByLabel('Workout Name')).toHaveValue('Push Updated');
  await page.getByLabel('Workout Name').fill('Scratch');
  await removeExercise(page, 'Bench Press');
  await page.getByRole('link', { name: 'Back to workouts' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('article', { name: 'Push Updated' }),
  ).toContainText('1 exercise');
  await expect(page.getByText('Scratch')).toHaveCount(0);

  await page
    .getByRole('article', { name: 'Push Updated' })
    .getByRole('button', { name: 'Actions for Push Updated' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByLabel('Workout Name').fill('Push Draft');
  await page.getByLabel('Add Exercise').fill('Squat');
  await page.getByRole('option', { name: 'Squat', exact: true }).click();
  await expect(page.getByText('2. Squat')).toBeVisible();

  await page.getByRole('button', { name: 'Save as duplicate' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const duplicateName = dialog.getByLabel('Workout name');
  await expect(duplicateName).toHaveValue('Push Draft (Copy)');
  await duplicateName.fill('Push Copy');
  await expect(
    dialog.getByRole('button', { name: 'Save duplicate' }),
  ).toBeEnabled();
  await duplicateName.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('article', { name: 'Push Copy' })).toContainText(
    '2 exercises',
  );
  await expect(
    page.getByRole('article', { name: 'Push Updated' }),
  ).toContainText('1 exercise');
  await expect(page.getByText('Push Draft')).toHaveCount(0);
});

test('reorders exercises in the builder and saves the new order', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();

  await page
    .getByRole('button', { name: 'Actions for Bench Press', exact: true })
    .click();
  await page.getByRole('menuitem', { name: 'Move down' }).click();
  await expect(page.getByText('1. Squat')).toBeVisible();
  await expect(page.getByText('2. Bench Press')).toBeVisible();
  await expect(page.getByText('Moved Bench Press to position 2')).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await page
    .getByRole('article', { name: 'Push Day' })
    .getByRole('button', { name: 'Actions for Push Day' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByText('1. Squat')).toBeVisible();
  await expect(page.getByText('2. Bench Press')).toBeVisible();
});

test('edit loads fresh template data after a snapshot restore replaces cached template', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByLabel('Workout Name')).toHaveValue('Push Day');
  await expect(page.getByText('1. Bench Press')).toBeVisible();

  await page.getByRole('link', { name: 'Back to workouts' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);

  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings\/?$/);
  await replaceSnapshot(page, buildRestoredSnapshot());

  await page.getByRole('tab', { name: 'Home' }).click();
  const restoredCard = page.getByRole('article', { name: 'Restored Push' });
  await expect(restoredCard).toBeVisible();
  await restoredCard
    .getByRole('button', { name: 'Actions for Restored Push' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page).toHaveURL(
    /\/edit\/?\?id=33333333-3333-4333-8333-333333333333$/,
  );
  await expect(page.getByLabel('Workout Name')).toHaveValue('Restored Push');
  await expect(page.getByText('1. Squat')).toBeVisible();
  await expect(page.getByText('1. Bench Press')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Actions for Squat', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Actions for Bench Press', exact: true }),
  ).toHaveCount(0);
});

test('edit does not render a cached template after a snapshot restore tombstones it', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByLabel('Workout Name')).toHaveValue('Push Day');

  await page.getByRole('link', { name: 'Back to workouts' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);

  await page.getByRole('tab', { name: 'Settings' }).click();
  await replaceSnapshot(page, buildDeletedTemplateSnapshot());

  await page.goBack();
  await expect(page).toHaveURL(/\/home\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(
    /\/edit\/?\?id=33333333-3333-4333-8333-333333333333$/,
  );
  await expect(page.getByText('Workout not found.')).toBeVisible();
  await expect(page.getByLabel('Workout Name')).toHaveCount(0);
});

test('edit save does not overwrite a template deleted while editing', async ({
  page,
  context,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByLabel('Workout Name')).toHaveValue('Push Day');

  const otherPage = await context.newPage();
  await otherPage.goto('./settings/');
  await replaceSnapshot(otherPage, buildDeletedTemplateSnapshot());
  await otherPage.close();

  await page.getByLabel('Workout Name').fill('Overwrite');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(
    page.getByText('This workout was deleted and can no longer be saved.'),
  ).toBeVisible();
  await expect(page).toHaveURL(
    /\/edit\/?\?id=33333333-3333-4333-8333-333333333333$/,
  );

  await page.goto('./home/');
  await expect(page.getByRole('article', { name: 'Overwrite' })).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Push Day' })).toHaveCount(0);
});

test('recovers from missing, unknown, and deleted edit ids', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  for (const path of [
    './edit/',
    './edit/?id=missing-id',
    `./edit/?id=${DELETED_TEMPLATE_ID}`,
  ]) {
    await page.goto(path);
    await expect(page.getByText('Workout not found.')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Back to home' }),
    ).toHaveAttribute('href', /\/home\/?$/);
  }

  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
});
