import { expect, test, type Page } from '@playwright/test';
import { formatMonthLabel, shiftMonth } from '../src/core/gym/session-calendar';
import { workoutColors } from '../src/lib/theme-colors';
import { openStarted } from './support';

const EXERCISE_BENCH_ID = '11111111-1111-4111-8111-111111111111';
const EXERCISE_SQUAT_ID = '22222222-2222-4222-8222-222222222222';

const SINGLE_SESSION_ID = 'a1111111-1111-4111-8111-111111111111';
const MULTI_OLDER_SESSION_ID = 'b2222222-2222-4222-8222-222222222222';
const MULTI_NEWER_SESSION_ID = 'c3333333-3333-4333-8333-333333333333';
const TODAY_SESSION_ID = 'd4444444-4444-4444-8444-444444444444';

const SINGLE_NAME = 'Previous Solo';
const MULTI_OLDER_NAME = 'Morning Squat';
const MULTI_NEWER_NAME = 'Evening Bench';
const TODAY_NAME = 'Today Squat';

const SESSION_START_OFFSET_MS = 20 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

function formatDayLabel(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatDayWorkoutLabel(date: Date, count: number): string {
  return `${formatDayLabel(date)}, ${count} ${
    count === 1 ? 'workout' : 'workouts'
  }`;
}

function cssColor(hex: string): string {
  const value = hex.slice(1);
  return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(
    value.slice(2, 4),
    16,
  )}, ${parseInt(value.slice(4, 6), 16)})`;
}

function todayCompletedAt(now: Date): Date {
  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  return new Date(
    Math.min(now.getTime(), Math.max(midnight + 1, now.getTime() - 5 * 60_000)),
  );
}

function buildCalendarFixture(now: Date) {
  const current = { year: now.getFullYear(), monthIndex: now.getMonth() };
  const previous = shiftMonth(current, -1);
  const createdAt = new Date(now.getTime() - 30 * DAY_MS).toISOString();

  const singleDate = new Date(previous.year, previous.monthIndex, 10, 12);
  const multiDate = new Date(previous.year, previous.monthIndex, 20, 12);
  const emptyDate = new Date(previous.year, previous.monthIndex, 15, 12);
  const multiOlderDate = new Date(previous.year, previous.monthIndex, 20, 8);
  const multiNewerDate = new Date(previous.year, previous.monthIndex, 20, 18);
  const todayDate = todayCompletedAt(now);

  const makeSession = (
    id: string,
    name: string,
    color: keyof typeof workoutColors,
    completedAt: Date,
    exerciseEntryId: string,
    setId: string,
    exerciseId: string,
  ) => {
    const completed = completedAt.toISOString();
    const startedAt = new Date(
      completedAt.getTime() - SESSION_START_OFFSET_MS,
    ).toISOString();
    return {
      id,
      templateId: null,
      name,
      color,
      status: 'completed',
      startedAt,
      completedAt: completed,
      updatedAt: completed,
      exercises: [
        {
          id: exerciseEntryId,
          exerciseId,
          trackingType: 'weight_reps',
          sets: [
            {
              id: setId,
              weight: 40,
              reps: 8,
              duration: null,
              parentSetId: null,
            },
          ],
        },
        ...(id === SINGLE_SESSION_ID
          ? [
              {
                id: '33333333-3333-4333-8333-333333333339',
                exerciseId: EXERCISE_SQUAT_ID,
                trackingType: 'weight_reps',
                sets: [],
              },
            ]
          : []),
      ],
    };
  };

  const snapshot = {
    version: 1,
    exportedAt: new Date(now.getTime() - 1_000).toISOString(),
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
        id: EXERCISE_SQUAT_ID,
        name: 'Squat',
        nameKey: 'squat',
        isCustom: true,
        trackingType: 'weight_reps',
        createdAt,
        updatedAt: createdAt,
      },
    ],
    workoutTemplates: [],
    workoutSessions: [
      makeSession(
        SINGLE_SESSION_ID,
        SINGLE_NAME,
        'violet',
        singleDate,
        '33333333-3333-4333-8333-333333333331',
        '44444444-4444-4444-8444-444444444441',
        EXERCISE_BENCH_ID,
      ),
      makeSession(
        MULTI_OLDER_SESSION_ID,
        MULTI_OLDER_NAME,
        'teal',
        multiOlderDate,
        '33333333-3333-4333-8333-333333333332',
        '44444444-4444-4444-8444-444444444442',
        EXERCISE_SQUAT_ID,
      ),
      makeSession(
        MULTI_NEWER_SESSION_ID,
        MULTI_NEWER_NAME,
        'coral',
        multiNewerDate,
        '33333333-3333-4333-8333-333333333333',
        '44444444-4444-4444-8444-444444444443',
        EXERCISE_BENCH_ID,
      ),
      makeSession(
        TODAY_SESSION_ID,
        TODAY_NAME,
        'amber',
        todayDate,
        '33333333-3333-4333-8333-333333333334',
        '44444444-4444-4444-8444-444444444444',
        EXERCISE_SQUAT_ID,
      ),
    ],
  };

  return {
    snapshot,
    now,
    single: { id: SINGLE_SESSION_ID, name: SINGLE_NAME, date: singleDate },
    multi: {
      date: multiDate,
      older: { id: MULTI_OLDER_SESSION_ID, name: MULTI_OLDER_NAME },
      newer: { id: MULTI_NEWER_SESSION_ID, name: MULTI_NEWER_NAME },
    },
    emptyDate,
    today: { id: TODAY_SESSION_ID, name: TODAY_NAME, date: todayDate },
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
  await page.goto('./calendar/');
}

async function openCalendarWithFixture(page: Page) {
  const fixture = buildCalendarFixture(new Date());
  await openStarted(page);
  await importSnapshot(page, fixture.snapshot);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: formatMonthLabel(fixture.now.getFullYear(), fixture.now.getMonth()),
      exact: true,
      level: 2,
    }),
  ).toBeVisible();
  return fixture;
}

async function goToPreviousMonth(
  page: Page,
  now: Date,
): Promise<{ readonly year: number; readonly monthIndex: number }> {
  const previous = shiftMonth(
    { year: now.getFullYear(), monthIndex: now.getMonth() },
    -1,
  );
  await page
    .getByRole('button', { name: 'Previous month', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: formatMonthLabel(previous.year, previous.monthIndex),
      exact: true,
      level: 2,
    }),
  ).toBeVisible();
  return previous;
}

test('navigates months and marks today', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  await goToPreviousMonth(page, fixture.now);

  const singleLink = page.getByRole('link', {
    name: formatDayWorkoutLabel(fixture.single.date, 1),
    exact: true,
  });
  await expect(singleLink).toBeVisible();
  await expect(singleLink).toHaveAttribute(
    'href',
    new RegExp(`.*/calendar/session/?\\?id=${fixture.single.id}$`),
  );
  const singleIndicator = singleLink.locator('[data-workout-color="violet"]');
  await expect(singleIndicator).toBeVisible();
  await expect(singleIndicator).toHaveCSS(
    'background-color',
    cssColor(workoutColors.violet.main),
  );

  const multiButton = page.getByRole('button', {
    name: formatDayWorkoutLabel(fixture.multi.date, 2),
    exact: true,
  });
  await expect(multiButton).toBeVisible();
  await expect(multiButton).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(
    multiButton.locator('[data-workout-color="coral"]'),
  ).toBeVisible();
  await expect(
    multiButton.locator('[data-workout-color="teal"]'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name: formatMonthLabel(fixture.now.getFullYear(), fixture.now.getMonth()),
      exact: true,
      level: 2,
    }),
  ).toBeVisible();
  const todayCell = page.locator('[aria-current="date"]');
  await expect(todayCell).toBeVisible();
  await expect(todayCell).toContainText(String(fixture.today.date.getDate()));
});

test('opens a single-workout day directly', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  await goToPreviousMonth(page, fixture.now);

  await page
    .getByRole('link', {
      name: formatDayWorkoutLabel(fixture.single.date, 1),
      exact: true,
    })
    .click();

  await expect(page).toHaveURL(
    new RegExp(`.*/calendar/session/?\\?id=${fixture.single.id}$`),
  );
  await expect(
    page.getByRole('heading', {
      name: fixture.single.name,
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Bench Press', { exact: true })).toBeVisible();
  await expect(page.getByText('Squat', { exact: true })).toHaveCount(0);
  const recap = page.getByRole('region', { name: 'Workout summary' });
  await expect(recap).toContainText('320');
  await expect(recap).toContainText('20m');
  await expect(recap).toContainText('Exercises');
});

test('deletes a completed workout from its detail page', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  await goToPreviousMonth(page, fixture.now);

  await page
    .getByRole('link', {
      name: formatDayWorkoutLabel(fixture.single.date, 1),
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`.*/calendar/session/?\\?id=${fixture.single.id}$`),
  );

  await page
    .getByRole('button', { name: 'Delete session', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Delete session?');
  await dialog
    .getByRole('button', { name: 'Delete session', exact: true })
    .click();

  await expect(page).toHaveURL(/.*\/calendar\/?$/);
  await goToPreviousMonth(page, fixture.now);
  await expect(
    page.getByRole('link', {
      name: formatDayWorkoutLabel(fixture.single.date, 1),
      exact: true,
    }),
  ).toHaveCount(0);
});

test('opens the picker for a multi-workout day', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  await goToPreviousMonth(page, fixture.now);

  await page
    .getByRole('button', {
      name: formatDayWorkoutLabel(fixture.multi.date, 2),
      exact: true,
    })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const links = dialog.getByRole('link');
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toContainText(fixture.multi.newer.name);
  await expect(links.nth(1)).toContainText(fixture.multi.older.name);
  await expect(
    links.nth(0).locator('[data-workout-color="coral"]'),
  ).toBeVisible();
  await expect(
    links.nth(1).locator('[data-workout-color="teal"]'),
  ).toBeVisible();
  await expect(dialog).toContainText(fixture.multi.newer.name);
  await expect(dialog).toContainText(fixture.multi.older.name);

  await dialog
    .getByRole('link', { name: new RegExp(fixture.multi.older.name) })
    .click();

  await expect(page).toHaveURL(
    new RegExp(`.*/calendar/session/?\\?id=${fixture.multi.older.id}$`),
  );
  await expect(
    page.getByRole('heading', {
      name: fixture.multi.older.name,
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
});

test('keeps an empty day non-interactive', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  await goToPreviousMonth(page, fixture.now);

  const emptyDateLabel = formatDayLabel(fixture.emptyDate);
  await expect(page.getByRole('link', { name: emptyDateLabel })).toHaveCount(0);
  await expect(page.getByRole('button', { name: emptyDateLabel })).toHaveCount(
    0,
  );

  const dayNumber = page.getByText(String(fixture.emptyDate.getDate()), {
    exact: true,
  });
  await expect(dayNumber).toHaveCount(1);
  await dayNumber.click();
  await expect(page).toHaveURL(/.*\/calendar\/?$/);
});

test('renders an empty month without interactive days', async ({ page }) => {
  const fixture = await openCalendarWithFixture(page);
  const current = {
    year: fixture.now.getFullYear(),
    monthIndex: fixture.now.getMonth(),
  };
  const emptyCursor = shiftMonth(current, -2);

  await goToPreviousMonth(page, fixture.now);
  await page
    .getByRole('button', { name: 'Previous month', exact: true })
    .click();

  const emptyLabel = formatMonthLabel(emptyCursor.year, emptyCursor.monthIndex);
  await expect(
    page.getByRole('heading', { name: emptyLabel, exact: true, level: 2 }),
  ).toBeVisible();
  const grid = page.getByRole('grid', { name: emptyLabel, exact: true });
  await expect(grid).toBeVisible();
  await expect(grid.getByRole('link')).toHaveCount(0);
  await expect(grid.getByRole('button')).toHaveCount(0);
});
