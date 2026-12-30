import { expect, test, type Page } from '@playwright/test';
import { openStarted } from './support';

const EXERCISE_BENCH_ID = '11111111-1111-4111-8111-111111111111';
const EXERCISE_SQUAT_ID = '22222222-2222-4222-8222-222222222222';
const PUSH_TEMPLATE_ID = '33333333-3333-4333-8333-333333333333';
const PULL_TEMPLATE_ID = '44444444-4444-4444-8444-444444444444';
const DELETED_TEMPLATE_ID = '55555555-5555-4555-8555-555555555555';
const ACTIVE_SESSION_ID = '66666666-6666-4666-8666-666666666666';
const ACTIVE_ENTRY_ID = '77777777-7777-4777-8777-777777777777';
const ACTIVE_SET_ID = '88888888-8888-4888-8888-888888888888';
const PUSH_LATEST_SESSION_ID = '99999999-9999-4999-8999-999999999999';
const PUSH_LATEST_ENTRY_ID = 'a1111111-1111-4111-8111-111111111111';
const PUSH_LATEST_SET_ID = 'a1111111-1111-4111-8111-111111111112';
const PUSH_LATEST_DROP_ID = 'a1111111-1111-4111-8111-111111111113';
const PUSH_LATEST_SET_TWO_ID = 'a1111111-1111-4111-8111-111111111116';
const PUSH_LATEST_SQUAT_ENTRY_ID = 'a1111111-1111-4111-8111-111111111114';
const PUSH_LATEST_SQUAT_SET_ID = 'a1111111-1111-4111-8111-111111111115';
const PUSH_OLDER_SESSION_ID = 'b2222222-2222-4222-8222-222222222221';
const PUSH_OLDER_ENTRY_ID = 'b2222222-2222-4222-8222-222222222222';
const PUSH_OLDER_SET_ID = 'b2222222-2222-4222-8222-222222222223';
const PULL_SESSION_ID = 'c3333333-3333-4333-8333-333333333331';
const PULL_ENTRY_ID = 'c3333333-3333-4333-8333-333333333332';
const PULL_SET_ID = 'c3333333-3333-4333-8333-333333333333';
const TODAY_SESSION_ID = 'd4444444-4444-4444-8444-444444444441';
const TODAY_ENTRY_ID = 'd4444444-4444-4444-8444-444444444442';
const TODAY_SET_ID = 'd4444444-4444-4444-8444-444444444443';

function buildSnapshot(
  options: { activeSession?: boolean; completedHistory?: boolean } = {},
) {
  const now = Date.now();
  const minutesAgo = (minutes: number) =>
    new Date(now - minutes * 60_000).toISOString();
  const daysAgo = (days: number) => minutesAgo(days * 24 * 60 + 10);
  const pushCreatedAt = minutesAgo(3 * 24 * 60);
  const pullCreatedAt = minutesAgo(2 * 24 * 60);
  const deletedCreatedAt = minutesAgo(4 * 24 * 60);
  const startedAt = minutesAgo(5);
  const activeSessions =
    options.activeSession === false
      ? []
      : [
          {
            id: ACTIVE_SESSION_ID,
            templateId: PUSH_TEMPLATE_ID,
            name: 'Active Push Session',
            color: 'rose',
            status: 'active',
            startedAt,
            completedAt: null,
            updatedAt: startedAt,
            exercises: [
              {
                id: ACTIVE_ENTRY_ID,
                exerciseId: EXERCISE_BENCH_ID,
                sets: [
                  {
                    id: ACTIVE_SET_ID,
                    weight: null,
                    reps: null,
                    parentSetId: null,
                  },
                ],
              },
            ],
          },
        ];
  const completedSessions =
    options.completedHistory === false
      ? []
      : [
          {
            id: PUSH_LATEST_SESSION_ID,
            templateId: PUSH_TEMPLATE_ID,
            name: 'Push Day',
            color: 'rose',
            status: 'completed',
            startedAt: daysAgo(3),
            completedAt: daysAgo(3),
            updatedAt: daysAgo(3),
            exercises: [
              {
                id: PUSH_LATEST_ENTRY_ID,
                exerciseId: EXERCISE_BENCH_ID,
                sets: [
                  {
                    id: PUSH_LATEST_SET_ID,
                    weight: 100,
                    reps: 5,
                    parentSetId: null,
                  },
                  {
                    id: PUSH_LATEST_DROP_ID,
                    weight: 80,
                    reps: 8,
                    parentSetId: PUSH_LATEST_SET_ID,
                  },
                  {
                    id: PUSH_LATEST_SET_TWO_ID,
                    weight: 100,
                    reps: 5,
                    parentSetId: null,
                  },
                ],
              },
              {
                id: PUSH_LATEST_SQUAT_ENTRY_ID,
                exerciseId: EXERCISE_SQUAT_ID,
                sets: [
                  {
                    id: PUSH_LATEST_SQUAT_SET_ID,
                    weight: 135,
                    reps: 5,
                    parentSetId: null,
                  },
                ],
              },
            ],
          },
          {
            id: PUSH_OLDER_SESSION_ID,
            templateId: PUSH_TEMPLATE_ID,
            name: 'Push Day',
            color: 'rose',
            status: 'completed',
            startedAt: daysAgo(8),
            completedAt: daysAgo(8),
            updatedAt: daysAgo(8),
            exercises: [
              {
                id: PUSH_OLDER_ENTRY_ID,
                exerciseId: EXERCISE_BENCH_ID,
                sets: [
                  {
                    id: PUSH_OLDER_SET_ID,
                    weight: 95,
                    reps: 5,
                    parentSetId: null,
                  },
                ],
              },
            ],
          },
          {
            id: PULL_SESSION_ID,
            templateId: PULL_TEMPLATE_ID,
            name: 'Pull Day',
            color: 'coral',
            status: 'completed',
            startedAt: daysAgo(6),
            completedAt: daysAgo(6),
            updatedAt: daysAgo(6),
            exercises: [
              {
                id: PULL_ENTRY_ID,
                exerciseId: EXERCISE_SQUAT_ID,
                sets: [
                  {
                    id: PULL_SET_ID,
                    weight: 135,
                    reps: 5,
                    parentSetId: null,
                  },
                ],
              },
            ],
          },
          {
            id: TODAY_SESSION_ID,
            templateId: null,
            name: 'Today Session',
            color: 'teal',
            status: 'completed',
            startedAt: minutesAgo(45),
            completedAt: minutesAgo(10),
            updatedAt: minutesAgo(10),
            exercises: [
              {
                id: TODAY_ENTRY_ID,
                exerciseId: EXERCISE_BENCH_ID,
                sets: [
                  {
                    id: TODAY_SET_ID,
                    weight: 85,
                    reps: 5,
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
    workoutSessions: [...activeSessions, ...completedSessions],
  };
}

async function importSnapshot(page: Page, snapshot: unknown): Promise<void> {
  await page.goto('./settings/');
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

test('shows the empty state and links to create', async ({ page }) => {
  await openStarted(page);

  await expect(
    page.getByRole('heading', { name: 'Workouts', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('No workouts yet.')).toBeVisible();
  await expect(page.getByRole('link', { name: '+ New' })).toHaveAttribute(
    'href',
    /\/create\/?$/,
  );
  await expect(
    page.getByRole('link', { name: 'Create workout' }),
  ).toHaveAttribute('href', /\/create\/?$/);
});

test('shows the resume banner, ordered templates, and resolves start conflicts', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const banner = page.getByRole('region', { name: 'Active workout' });
  await expect(banner).toContainText('Active Push Session');
  await expect(banner).toContainText(/Started \d+m ago/);
  await expect(banner.getByRole('link', { name: 'Resume' })).toHaveAttribute(
    'href',
    /\/active\/?$/,
  );

  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Push Day');
  await expect(cards.nth(0)).toContainText('Last done 3d ago');
  await expect(cards.nth(0)).toContainText('2 exercises');
  await expect(cards.nth(0)).not.toContainText('completed');
  await expect(cards.nth(0)).not.toContainText('sets');
  await expect(cards.nth(0)).toContainText('Bench Press, Squat');
  await expect(cards.nth(0)).not.toContainText('Suggested');
  await expect(cards.nth(1)).toContainText('Pull Day');
  await expect(cards.nth(1)).toContainText('Last done 6d ago');
  await expect(cards.nth(1)).toContainText('1 exercise');
  await expect(cards.nth(1)).not.toContainText('completed');
  await expect(cards.nth(1)).not.toContainText('sets');
  await expect(cards.nth(1)).toContainText('Squat');
  await expect(cards.nth(1)).not.toContainText('Suggested');
  await expect(page.getByText('Legacy Split')).toHaveCount(0);

  await expect(page.getByRole('region', { name: 'This week' })).toBeVisible();

  const pullCard = page.getByRole('article', { name: 'Pull Day' });
  await pullCard.getByRole('button', { name: 'Start' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(
    'Active Push Session is already in progress.',
  );
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await pullCard.getByRole('button', { name: 'Start' }).click();
  await dialog.getByRole('button', { name: 'Resume' }).click();
  await expect(page).toHaveURL(/\/active\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Active Push Session', level: 1 }),
  ).toBeVisible();

  await page.goto('./home/');
  await page
    .getByRole('article', { name: 'Pull Day' })
    .getByRole('button', { name: 'Start' })
    .click();
  await dialog.getByRole('button', { name: 'Discard and start' }).click();
  await expect(page).toHaveURL(/\/active\/?$/);

  await page.goto('./home/');
  await expect(page.getByText('Active Push Session')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toContainText('Pull Day');
});

test('cancels the active session from the resume banner', async ({ page }) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const banner = page.getByRole('region', { name: 'Active workout' });
  await banner.getByRole('button', { name: 'Cancel' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Cancel this workout?');
  await dialog.getByRole('button', { name: 'Cancel workout' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toHaveCount(0);
});

test('starts a template directly when no session is active', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot({ activeSession: false }));
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toHaveCount(0);

  await page
    .getByRole('article', { name: 'Pull Day' })
    .getByRole('button', { name: 'Start' })
    .click();
  await expect(page).toHaveURL(/\/active\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Pull Day', level: 1 }),
  ).toBeVisible();

  await page.goto('./home/');
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toContainText('Pull Day');
});

test('suggests the least recently performed template without an active session', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot({ activeSession: false }));

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  const pullCard = page.getByRole('article', { name: 'Pull Day' });
  await expect(pullCard).toContainText('Suggested');
  await expect(pushCard).not.toContainText('Suggested');
});

test('hides the weekly strip and suggestions without completed history', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(
    page,
    buildSnapshot({ activeSession: false, completedHistory: false }),
  );

  await expect(page.getByRole('region', { name: 'This week' })).toHaveCount(0);
  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await expect(pushCard).toContainText('Not done yet');
  await expect(pushCard).not.toContainText('completed');
  await expect(pushCard).not.toContainText('sets');
  await expect(pushCard).not.toContainText('Suggested');
  await expect(
    page.getByRole('article', { name: 'Pull Day' }),
  ).not.toContainText('Suggested');
});

test('shows workout colors in the static weekly activity strip', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot({ activeSession: false }));

  const weekly = page.getByRole('region', { name: 'This week' });
  await expect(weekly).toBeVisible();
  await expect(weekly.locator('[data-workout-color="teal"]')).toBeVisible();
  await weekly.click();
  await expect(page).toHaveURL(/\/home\/?$/);
});

test('confirms template deletion and keeps the tombstone after reload', async ({
  page,
}) => {
  await openStarted(page);
  await importSnapshot(page, buildSnapshot());

  const pushCard = page.getByRole('article', { name: 'Push Day' });
  await expect(pushCard).toBeVisible();
  await pushCard.getByRole('button', { name: 'Actions for Push Day' }).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute(
    'href',
    /\/edit\/?\?id=33333333-3333-4333-8333-333333333333$/,
  );
  await menu.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Push Day');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('article', { name: 'Push Day' })).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Pull Day' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toContainText('Active Push Session');

  await page.reload();
  await expect(page.getByRole('article', { name: 'Push Day' })).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Pull Day' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Active workout' }),
  ).toContainText('Active Push Session');
});
