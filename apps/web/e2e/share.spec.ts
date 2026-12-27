import type { SharedWorkout } from '@branz/contracts';
import { expect, test, type Page } from '@playwright/test';
import { ONBOARDING_DONE_KEY } from '../src/core/identity/identity';
import { PENDING_SHARED_WORKOUT_KEY } from '../src/core/share/pending-share';
import { SHARE_LINK_SUCCESS_NOTICE } from '../src/core/share/share-link';
import {
  INVALID_SHARED_WORKOUT_MESSAGE,
  SHARED_WORKOUT_TRANSFER_PREFIX,
  encodeSharedWorkout,
} from '../src/core/share/shared-workout';
import { withBasePath } from '../src/lib/base-path';
import { openAsUser, seedUser } from './support';

const EXERCISE_BENCH_ID = '11111111-1111-4111-8111-111111111111';
const EXERCISE_LANDMINE_ID = '22222222-2222-4222-8222-222222222222';
const SHARED_TEMPLATE_ID = '33333333-3333-4333-8333-333333333333';

const SHARED_WORKOUT: SharedWorkout = {
  version: 1,
  name: 'Shared Push',
  exercises: [
    { name: 'Bench Press', trackingType: 'weight_reps' },
    { name: 'Landmine Press', trackingType: 'time' },
  ],
};

function buildShareSnapshot() {
  const now = Date.now();
  const minutesAgo = (minutes: number) =>
    new Date(now - minutes * 60_000).toISOString();
  const createdAt = minutesAgo(2 * 24 * 60);

  return {
    version: 1,
    exportedAt: minutesAgo(1),
    exercises: [
      {
        id: EXERCISE_BENCH_ID,
        name: 'Bench Press',
        nameKey: 'bench press',
        isCustom: true,
        trackingType: 'weight_reps',
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: EXERCISE_LANDMINE_ID,
        name: 'Landmine Press',
        nameKey: 'landmine press',
        isCustom: true,
        trackingType: 'time',
        createdAt,
        updatedAt: createdAt,
      },
    ],
    workoutTemplates: [
      {
        id: SHARED_TEMPLATE_ID,
        name: 'Push Day',
        exerciseIds: [EXERCISE_BENCH_ID, EXERCISE_LANDMINE_ID],
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      },
    ],
    workoutSessions: [],
  };
}

async function importSnapshot(page: Page, snapshot: unknown): Promise<void> {
  await page.goto('./account/');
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
  await page.goto('./home/');
}

function readPendingCode(page: Page): Promise<string | null> {
  return page.evaluate(
    (key) => sessionStorage.getItem(key),
    PENDING_SHARED_WORKOUT_KEY,
  );
}

async function openShareLink(page: Page, code: string): Promise<void> {
  await page.goto(`./create/?share=${encodeURIComponent(code)}`);
}

async function completeAccountStep(page: Page, name = 'Sam'): Promise<void> {
  const continueInBrowser = page.getByRole('button', {
    name: 'Continue in browser',
  });
  const nameInput = page.getByRole('textbox', { name: 'Name', exact: true });
  await expect(continueInBrowser.or(nameInput)).toBeVisible();
  if (await continueInBrowser.isVisible()) {
    await continueInBrowser.click();
  }
  await expect(nameInput).toBeVisible();
  await nameInput.fill(name);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

test('shares a workout link and creates a copy from the shared link', async ({
  page,
  context,
}) => {
  await openAsUser(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(page.url()).origin,
  });
  await importSnapshot(page, buildShareSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  const shareItem = page.getByRole('menuitem', { name: 'Share', exact: true });
  await expect(shareItem).toBeEnabled();
  await shareItem.click();

  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(`?share=${SHARED_WORKOUT_TRANSFER_PREFIX}`);
  await expect(page.getByText(SHARE_LINK_SUCCESS_NOTICE)).toBeVisible();

  const link = await page.evaluate(() => navigator.clipboard.readText());
  const shareUrl = new URL(link);
  expect(shareUrl.origin).toBe(new URL(page.url()).origin);
  expect(shareUrl.pathname).toBe(withBasePath('/create/'));
  const code = shareUrl.searchParams.get('share');
  expect(code?.startsWith(SHARED_WORKOUT_TRANSFER_PREFIX)).toBe(true);

  await page.goto(shareUrl.href);

  const nameField = page.getByLabel('Workout Name');
  await expect(nameField).toHaveValue('Push Day');
  await expect(page.getByText('1. Bench Press')).toBeVisible();
  await expect(page.getByText('2. Landmine Press')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Tracking type for Landmine Press' }),
  ).toContainText('Time');

  await nameField.fill('Shared Push Copy');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);

  const createdCard = page.getByRole('article', { name: 'Shared Push Copy' });
  await expect(createdCard).toContainText('2 exercises');
  await page.reload();
  await expect(
    page.getByRole('article', { name: 'Shared Push Copy' }),
  ).toContainText('2 exercises');
  await expect(page.getByRole('article', { name: 'Push Day' })).toBeVisible();
});

test('resumes a shared workout after onboarding a new signed-out user', async ({
  page,
}) => {
  const code = await encodeSharedWorkout(SHARED_WORKOUT);
  await openShareLink(page, code);

  await expect(page).toHaveURL(/\/onboarding\/?$/);
  await expect.poll(() => readPendingCode(page)).toBe(code);

  await completeAccountStep(page);
  await expect(
    page.getByRole('heading', { name: "You're all set", level: 1 }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Open app' }).click();

  await expect(page).toHaveURL(/\/create\/\?share=/);
  const url = new URL(page.url());
  expect(url.pathname).toBe(withBasePath('/create/'));
  expect(url.searchParams.get('share')).toBe(code);

  const nameField = page.getByLabel('Workout Name');
  await expect(nameField).toHaveValue('Shared Push');
  await expect(page.getByText('1. Bench Press')).toBeVisible();
  await expect(page.getByText('2. Landmine Press')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Tracking type for Landmine Press' }),
  ).toContainText('Time');
  await expect.poll(() => readPendingCode(page)).toBeNull();

  await nameField.fill('Shared Push Copy');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/home\/?$/);

  const createdCard = page.getByRole('article', { name: 'Shared Push Copy' });
  await expect(createdCard).toContainText('2 exercises');
  await page.reload();
  await expect(
    page.getByRole('article', { name: 'Shared Push Copy' }),
  ).toContainText('2 exercises');

  await createdCard
    .getByRole('button', { name: 'Actions for Shared Push Copy' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  await expect(page.getByText('1. Bench Press')).toBeVisible();
  await expect(page.getByText('2. Landmine Press')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Tracking type for Landmine Press' }),
  ).toContainText('Time');
});

test('resumes a pending share from the signed-in landing page', async ({
  page,
}) => {
  const code = await encodeSharedWorkout(SHARED_WORKOUT);
  await seedUser(page);
  await page.evaluate(({ key, value }) => sessionStorage.setItem(key, value), {
    key: PENDING_SHARED_WORKOUT_KEY,
    value: code,
  });
  await page.goto('./');

  await expect(page).toHaveURL(/\/create\/\?share=/);
  await expect(page.getByLabel('Workout Name')).toHaveValue('Shared Push');
  await expect.poll(() => readPendingCode(page)).toBeNull();
});

test('rejects an invalid share link when signed in and clears a matching pending code', async ({
  page,
}) => {
  await openAsUser(page);
  await page.evaluate(({ key, value }) => sessionStorage.setItem(key, value), {
    key: PENDING_SHARED_WORKOUT_KEY,
    value: 'not-valid',
  });
  await openShareLink(page, 'not-valid');

  await expect(page.getByText(INVALID_SHARED_WORKOUT_MESSAGE)).toBeVisible();
  await expect(page).toHaveURL(/\/create\/\?share=not-valid$/);
  await expect.poll(() => readPendingCode(page)).toBeNull();

  const otherCode = `${SHARED_WORKOUT_TRANSFER_PREFIX}other`;
  await page.evaluate(({ key, value }) => sessionStorage.setItem(key, value), {
    key: PENDING_SHARED_WORKOUT_KEY,
    value: otherCode,
  });
  await openShareLink(page, 'not-valid');

  await expect(page.getByText(INVALID_SHARED_WORKOUT_MESSAGE)).toBeVisible();
  expect(await readPendingCode(page)).toBe(otherCode);
});

test('rejects an invalid share link when signed out and stays on create', async ({
  page,
}) => {
  await openShareLink(page, 'not-valid');

  await expect(page.getByText(INVALID_SHARED_WORKOUT_MESSAGE)).toBeVisible();
  await expect(page).toHaveURL(/\/create\/\?share=not-valid$/);
  expect(await readPendingCode(page)).toBeNull();
});

test('routes a returning signed-out user to the shared workout after the account step', async ({
  page,
}) => {
  const code = await encodeSharedWorkout(SHARED_WORKOUT);
  await page.goto('./');
  await page.evaluate(
    (key) => localStorage.setItem(key, new Date().toISOString()),
    ONBOARDING_DONE_KEY,
  );
  await openShareLink(page, code);

  await expect(page).toHaveURL(/\/onboarding\/?$/);
  await expect.poll(() => readPendingCode(page)).toBe(code);

  await completeAccountStep(page);

  await expect(page).toHaveURL(/\/create\/\?share=/);
  const url = new URL(page.url());
  expect(url.pathname).toBe(withBasePath('/create/'));
  expect(url.searchParams.get('share')).toBe(code);
  await expect(page.getByLabel('Workout Name')).toHaveValue('Shared Push');
  await expect.poll(() => readPendingCode(page)).toBeNull();
});
