import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { BUILT_IN_EXERCISES } from '../src/core/gym/seed';
import { openAsUser, openBackupSection, readStoredAccounts } from './support';

const SEEDED_EXERCISE_COUNT = BUILT_IN_EXERCISES.length;
const IMPORTED_EXERCISE_ID = '11111111-1111-4111-8111-111111111111';
const IMPORTED_TEMPLATE_ID = '22222222-2222-4222-8222-222222222222';
const IMPORTED_TOMBSTONE_TEMPLATE_ID = '66666666-6666-4666-8666-666666666666';

const importedSnapshot = {
  version: 1,
  exportedAt: '2020-01-01T00:00:00.000Z',
  exercises: [
    {
      id: IMPORTED_EXERCISE_ID,
      name: 'Imported Curl',
      nameKey: 'imported curl',
      isCustom: true,
      trackingType: 'weight_reps',
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
    },
  ],
  workoutTemplates: [
    {
      id: IMPORTED_TEMPLATE_ID,
      name: 'Imported Push',
      exerciseIds: [IMPORTED_EXERCISE_ID],
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
      deletedAt: null,
    },
    {
      id: IMPORTED_TOMBSTONE_TEMPLATE_ID,
      name: 'Old Split',
      exerciseIds: [IMPORTED_EXERCISE_ID],
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-02T00:00:00.000Z',
      deletedAt: '2020-01-02T00:00:00.000Z',
    },
  ],
  workoutSessions: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      templateId: IMPORTED_TEMPLATE_ID,
      name: 'Imported Push',
      status: 'active',
      startedAt: '2020-01-01T01:00:00.000Z',
      completedAt: null,
      updatedAt: '2020-01-01T01:00:00.000Z',
      exercises: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          exerciseId: IMPORTED_EXERCISE_ID,
          trackingType: 'weight_reps',
          sets: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              weight: null,
              reps: null,
              duration: null,
              parentSetId: null,
            },
          ],
        },
      ],
    },
  ],
};

const IMPORTED_SUMMARY =
  'Incoming backup: 1 exercise (1 custom), 1 template, 1 active and 0 completed sessions.';

async function importBackupFile(page: Page, snapshot: unknown) {
  await openBackupSection(page, 'Portable file');
  await page.getByLabel('Import backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(snapshot)),
  });
}

async function exportSnapshot(page: Page) {
  await page.goto('./account/');
  await openBackupSection(page, 'Portable file');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('twig-lift-snapshot.json');
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();
  if (!backupPath) {
    throw new Error('Expected a downloaded backup path');
  }
  return JSON.parse(await readFile(backupPath, 'utf8')) as Record<
    string,
    unknown
  >;
}

test('exports a backup and restores it after local changes', async ({
  page,
}) => {
  await openAsUser(page);
  const initialAccounts = await readStoredAccounts(page);
  expect(initialAccounts).toHaveLength(1);
  const initial = await exportSnapshot(page);
  expect(initial.version).toBe(1);
  expect(initial.exportedAt).toEqual(expect.any(String));
  expect(initial.exercises).toHaveLength(SEEDED_EXERCISE_COUNT);
  expect(initial.workoutTemplates).toEqual([]);
  expect(initial.workoutSessions).toEqual([]);
  expect(initial).not.toHaveProperty('accounts');

  await page.goto('./account/');
  const dialog = page.getByRole('dialog');
  await importBackupFile(page, importedSnapshot);
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Restore snapshot?' }),
  ).toBeVisible();
  await expect(dialog.getByText(IMPORTED_SUMMARY)).toBeVisible();
  await expect(
    dialog.getByText(
      'Restoring replaces all local workout data on this device. Device settings are not changed.',
    ),
  ).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  const afterCancel = await exportSnapshot(page);
  expect(afterCancel.workoutTemplates).toEqual([]);

  await page.goto('./account/');
  await importBackupFile(page, importedSnapshot);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Backup restored.')).toBeVisible();

  const restored = await exportSnapshot(page);
  expect(restored.exercises).toEqual(importedSnapshot.exercises);
  expect(restored.workoutTemplates).toEqual(importedSnapshot.workoutTemplates);
  expect(restored.workoutTemplates).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: IMPORTED_TOMBSTONE_TEMPLATE_ID,
        name: 'Old Split',
        deletedAt: '2020-01-02T00:00:00.000Z',
      }),
    ]),
  );
  expect(restored.workoutSessions).toEqual(importedSnapshot.workoutSessions);

  expect(await readStoredAccounts(page)).toEqual(initialAccounts);

  await page.reload();
  await openBackupSection(page, 'Portable file');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();
  expect(await readStoredAccounts(page)).toEqual(initialAccounts);
  const afterReload = await exportSnapshot(page);
  expect(afterReload.exercises).toEqual(importedSnapshot.exercises);
  expect(afterReload.workoutTemplates).toEqual(
    importedSnapshot.workoutTemplates,
  );
  expect(afterReload.workoutTemplates).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: IMPORTED_TOMBSTONE_TEMPLATE_ID,
        name: 'Old Split',
        deletedAt: '2020-01-02T00:00:00.000Z',
      }),
    ]),
  );
  expect(afterReload.workoutSessions).toEqual(importedSnapshot.workoutSessions);
});

test('copies and restores a transfer code through the clipboard', async ({
  page,
  context,
}) => {
  await openAsUser(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(page.url()).origin,
  });

  await page.goto('./account/');
  await openBackupSection(page, 'Transfer code');
  const codeField = page.getByRole('textbox', { name: 'Transfer code' });
  const restoreCodeButton = page.getByRole('button', { name: 'Restore code' });
  const pasteButton = page.getByRole('button', {
    name: 'Paste from clipboard',
  });
  const copyButton = page.getByRole('button', { name: 'Copy transfer code' });
  await expect(restoreCodeButton).toBeDisabled();
  await codeField.fill('   ');
  await expect(restoreCodeButton).toBeDisabled();
  await codeField.fill('');

  await copyButton.click();
  await expect(
    page.getByText(
      'Transfer code copied to the clipboard. Device settings are not included.',
    ),
  ).toBeVisible();
  const clipboardCode = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(clipboardCode.startsWith('twiglift1.')).toBe(true);

  const dialog = page.getByRole('dialog');
  await importBackupFile(page, importedSnapshot);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();

  await openBackupSection(page, 'Transfer code');
  await pasteButton.click();
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText(
      `Incoming backup: ${SEEDED_EXERCISE_COUNT} exercises (0 custom), 0 templates, 0 active and 0 completed sessions.`,
    ),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Transfer code restored.')).toBeVisible();

  const restored = await exportSnapshot(page);
  expect(restored.exercises).toHaveLength(SEEDED_EXERCISE_COUNT);
  expect(restored.workoutTemplates).toEqual([]);
  expect(restored.workoutSessions).toEqual([]);
});

test('reports friendly errors for invalid backup files without opening the dialog', async ({
  page,
}) => {
  await openAsUser(page, './account/');
  await openBackupSection(page, 'Portable file');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();
  const importInput = page.getByLabel('Import backup file');

  await importInput.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ not valid json'),
  });
  await expect(page.getByText('This file is not valid JSON.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await importInput.setInputFiles({
    name: 'wrong-shape.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 999 })),
  });
  await expect(
    page.getByText('This is not a valid twig.lift snapshot.'),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('disables transfer controls while a backup import is staging', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalText = File.prototype.text;
    const gate = {
      hold: false,
      started: false,
      release: null as (() => void) | null,
    };
    (window as unknown as { __backupReadGate: typeof gate }).__backupReadGate =
      gate;
    File.prototype.text = function (this: File) {
      if (!gate.hold) {
        return originalText.call(this);
      }
      gate.started = true;
      return new Promise<string>((resolve, reject) => {
        gate.release = () => {
          originalText.call(this).then(resolve, reject);
        };
      });
    };
  });
  await openAsUser(page, './account/');

  const exportButton = page.getByRole('button', { name: 'Export backup' });
  const importButton = page.getByRole('button', { name: 'Import backup' });
  const copyButton = page.getByRole('button', { name: 'Copy transfer code' });
  const pasteButton = page.getByRole('button', {
    name: 'Paste from clipboard',
  });
  const restoreCodeButton = page.getByRole('button', { name: 'Restore code' });
  const codeField = page.getByRole('textbox', { name: 'Transfer code' });

  await openBackupSection(page, 'Transfer code');
  await expect(copyButton).toBeVisible();
  await codeField.fill('twiglift1.pending');
  await expect(restoreCodeButton).toBeEnabled();

  await openBackupSection(page, 'Portable file');
  await page.evaluate(() => {
    (
      window as unknown as { __backupReadGate: { hold: boolean } }
    ).__backupReadGate.hold = true;
  });
  await page.getByLabel('Import backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(importedSnapshot)),
  });
  await page.waitForFunction(() => {
    return (window as unknown as { __backupReadGate: { started: boolean } })
      .__backupReadGate.started;
  });

  await expect(exportButton).toBeDisabled();
  await expect(importButton).toBeDisabled();

  await openBackupSection(page, 'Transfer code');
  await expect(copyButton).toBeDisabled();
  await expect(pasteButton).toBeDisabled();
  await expect(restoreCodeButton).toBeDisabled();
  await expect(codeField).toBeDisabled();

  await page.evaluate(() => {
    const gate = (
      window as unknown as {
        __backupReadGate: { release: (() => void) | null };
      }
    ).__backupReadGate;
    gate.release?.();
  });

  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCount(1);
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Restore snapshot?' }),
  ).toBeVisible();
  await expect(dialog.getByText('Backup file')).toBeVisible();
  await expect(dialog.getByText(IMPORTED_SUMMARY)).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(copyButton).toBeEnabled();
  await expect(codeField).toBeEnabled();
  await expect(restoreCodeButton).toBeEnabled();

  await openBackupSection(page, 'Portable file');
  await expect(exportButton).toBeEnabled();
  await expect(importButton).toBeEnabled();
});
