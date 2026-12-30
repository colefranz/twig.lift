import 'fake-indexeddb/auto';
import {
  RECORD_NAME_MAX_LENGTH,
  WORKOUT_COLORS,
  normalizeExerciseName,
  type TrackingType,
} from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Storage, StorageWriteEvent } from '../storage';
import { createAppDatabase } from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import {
  ActiveSessionExistsError,
  GymNotFoundError,
  GymValidationError,
} from './errors';
import { createGymService, type GymService } from './service';

const cleanups: Array<() => Promise<void>> = [];
const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function createUuidSequence(): () => string {
  let counter = 0;
  return () => {
    counter += 1;
    const suffix = String(counter).padStart(12, '0');
    return `00000000-0000-4000-8000-${suffix}`;
  };
}

function trackService(): { storage: Storage; gym: GymService } {
  const name = `twig-lift-service-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({
    databaseName: name,
    now: () => new Date(TIMESTAMP),
    createId: createUuidSequence(),
  });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return { storage, gym: createGymService(storage) };
}

async function addExercise(
  storage: Storage,
  id: string,
  name: string,
  trackingType: TrackingType = 'weight_reps',
): Promise<void> {
  const timestamp = storage.clock.nextTimestamp();
  await storage.gym.exercises.write((writer) =>
    writer.put({
      id,
      name,
      nameKey: normalizeExerciseName(name),
      isCustom: true,
      trackingType,
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );
}

function collectWrites(storage: Storage): StorageWriteEvent[] {
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return events;
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('catalog', () => {
  it('reuses an existing exercise by normalized name', async () => {
    const { gym } = trackService();

    const created = await gym.findOrCreateExercise('  Custom Press  ');
    const reused = await gym.findOrCreateExercise('CUSTOM   press');

    expect(created).toMatchObject({
      name: 'Custom Press',
      nameKey: 'custom press',
      isCustom: true,
      trackingType: 'weight_reps',
    });
    expect(reused.id).toBe(created.id);
    expect(await gym.listExercises()).toHaveLength(1);
    expect(await gym.getExercise(created.id)).toEqual(created);
    await expect(gym.findOrCreateExercise('   ')).rejects.toBeInstanceOf(
      GymValidationError,
    );
  });

  it('creates missing shared exercises in order with one write', async () => {
    const { storage, gym } = trackService();
    const events = collectWrites(storage);

    const created = await gym.findOrCreateExercises([
      { name: '  Back Squat  ', trackingType: 'weight_reps' },
      { name: 'Plank', trackingType: 'time' },
      { name: 'Push-Up', trackingType: 'reps_only' },
    ]);

    expect(created.map((exercise) => exercise.name)).toEqual([
      'Back Squat',
      'Plank',
      'Push-Up',
    ]);
    expect(created.map((exercise) => exercise.trackingType)).toEqual([
      'weight_reps',
      'time',
      'reps_only',
    ]);
    expect(created.every((exercise) => exercise.isCustom)).toBe(true);
    expect(new Set(created.map((exercise) => exercise.id)).size).toBe(3);
    expect(events).toEqual([{ stores: ['exercises'], origin: 'local' }]);
    expect(await gym.listExercises()).toHaveLength(3);
  });

  it('reuses existing exercises and collapses duplicate inputs', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Back Squat', 'reps_only');
    const existing = await gym.getExercise('ex-a');

    const resolved = await gym.findOrCreateExercises([
      { name: '  back   squat ', trackingType: 'time' },
      { name: 'Plank', trackingType: 'time' },
      { name: 'BACK SQUAT', trackingType: 'weight_reps' },
      { name: 'plank', trackingType: 'weight_reps' },
    ]);

    expect(resolved.map((exercise) => exercise.id)).toEqual([
      'ex-a',
      resolved[1]!.id,
      'ex-a',
      resolved[1]!.id,
    ]);
    expect(resolved[0]).toEqual(existing);
    expect(resolved[2]).toBe(resolved[0]);
    expect(resolved[3]).toBe(resolved[1]);
    expect(resolved[1]).toMatchObject({
      name: 'Plank',
      isCustom: true,
      trackingType: 'time',
    });
    expect(await gym.listExercises()).toHaveLength(2);
  });

  it('rejects invalid shared exercises without writing', async () => {
    const { storage, gym } = trackService();
    const events = collectWrites(storage);

    await expect(
      gym.findOrCreateExercises([
        { name: 'Plank', trackingType: 'time' },
        { name: '   ', trackingType: 'time' },
      ]),
    ).rejects.toBeInstanceOf(GymValidationError);

    expect(events).toEqual([]);
    expect(await gym.listExercises()).toEqual([]);
  });

  it('returns an empty list without writing for empty input', async () => {
    const { storage, gym } = trackService();
    const events = collectWrites(storage);

    expect(await gym.findOrCreateExercises([])).toEqual([]);
    expect(events).toEqual([]);
  });
});

describe('tracking types', () => {
  it('persists a tracking type and updates the active session', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Push-Up', 'reps_only');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const setId = started.exercises[0]!.sets[0]!.id;
    expect(started.exercises[0]!.trackingType).toBe('reps_only');

    await gym.setSessionSetReps(setId, 12);
    const switched = await gym.setExerciseTrackingType('ex-a', 'time');

    expect(switched.trackingType).toBe('time');
    expect((await gym.getExercise('ex-a'))!.trackingType).toBe('time');
    const active = await gym.getActiveSession();
    expect(active!.exercises[0]!.trackingType).toBe('time');
    expect(active!.exercises[0]!.sets).toHaveLength(2);
    await expect(
      gym.setExerciseTrackingType('missing', 'time'),
    ).rejects.toBeInstanceOf(GymNotFoundError);

    await gym.finishSession();
    const next = await gym.startSession(template.id);
    expect(next.exercises[0]!.trackingType).toBe('time');
  });

  it('sets durations, validates them, and keeps them in last performance', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Plank', 'time');
    const template = await gym.createTemplate({
      name: 'Core',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const setId = started.exercises[0]!.sets[0]!.id;

    const filled = await gym.setSessionSetDuration(setId, 45);
    expect(filled.exercises[0]!.sets).toHaveLength(2);
    expect(filled.exercises[0]!.sets[0]).toMatchObject({ duration: 45 });
    await expect(gym.setSessionSetDuration(setId, -5)).rejects.toBeInstanceOf(
      GymValidationError,
    );
    await expect(gym.setSessionSetDuration(setId, 1.5)).rejects.toBeInstanceOf(
      GymValidationError,
    );

    const finished = await gym.finishSession();
    const last = await gym.getLastPerformance('ex-a');
    expect(last).toMatchObject({
      sessionId: finished.id,
      trackingType: 'time',
    });
    expect(last!.sets).toHaveLength(1);
    expect(last!.sets[0]!.duration).toBe(45);
  });

  it('keeps the recorded tracking type on last performance after a global change', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Calf Raise', 'reps_only');
    const template = await gym.createTemplate({
      name: 'Legs',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const setId = started.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetReps(setId, 15);
    const finished = await gym.finishSession();

    await gym.setExerciseTrackingType('ex-a', 'weight_reps');
    const next = await gym.startSession(template.id);
    expect(next.exercises[0]!.trackingType).toBe('weight_reps');

    const last = await gym.getLastPerformance('ex-a');
    expect(last).toMatchObject({
      sessionId: finished.id,
      trackingType: 'reps_only',
    });
    expect(last!.sets[0]).toMatchObject({ weight: null, reps: 15 });
  });
});

describe('templates', () => {
  it('creates, updates, duplicates, and soft-deletes templates in creation order', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');

    const push = await gym.createTemplate({
      name: '  Push Day  ',
      exerciseIds: ['ex-a', 'ex-b'],
    });
    const pull = await gym.createTemplate({
      name: 'Pull Day',
      exerciseIds: ['ex-b'],
    });

    expect(push.name).toBe('Push Day');
    expect(push.deletedAt).toBeNull();
    expect((await gym.listTemplates()).map((entry) => entry.id)).toEqual([
      push.id,
      pull.id,
    ]);
    expect(await gym.getTemplate(push.id)).toEqual(push);

    const updated = await gym.updateTemplate(pull.id, {
      name: 'Pull',
      exerciseIds: ['ex-b', 'ex-a'],
    });
    expect(updated.name).toBe('Pull');
    expect(updated.createdAt).toBe(pull.createdAt);
    expect(updated.updatedAt > pull.updatedAt).toBe(true);

    const copy = await gym.duplicateTemplate(pull.id);
    expect(copy.name).toBe('Pull (Copy)');
    expect(copy.exerciseIds).toEqual(['ex-b', 'ex-a']);
    expect(copy.id).not.toBe(pull.id);
    expect(copy.deletedAt).toBeNull();

    const tombstone = await gym.softDeleteTemplate(push.id);
    expect(tombstone.deletedAt).not.toBeNull();
    expect(tombstone.updatedAt).toBe(tombstone.deletedAt);
    expect(await gym.getTemplate(push.id)).toBeNull();
    expect((await gym.listTemplates()).map((entry) => entry.id)).toEqual([
      pull.id,
      copy.id,
    ]);
    expect(
      await storage.gym.workoutTemplates.read((reader) => reader.get(push.id)),
    ).toMatchObject({ deletedAt: tombstone.deletedAt });
    expect(await gym.getTemplate('missing')).toBeNull();
    await expect(
      gym.updateTemplate(push.id, { name: 'Nope', exerciseIds: ['ex-a'] }),
    ).rejects.toBeInstanceOf(GymNotFoundError);
  });

  it('rejects invalid templates and unknown exercise references', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');

    await expect(
      gym.createTemplate({ name: 'No exercises', exerciseIds: [] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.createTemplate({ name: 'Unknown', exerciseIds: ['missing'] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.createTemplate({ name: 'Repeat', exerciseIds: ['ex-a', 'ex-a'] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.createTemplate({ name: '   ', exerciseIds: ['ex-a'] }),
    ).rejects.toBeInstanceOf(GymValidationError);
  });

  it('caps duplicate template names at the maximum length', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const source = await gym.createTemplate({
      name: 'A'.repeat(RECORD_NAME_MAX_LENGTH),
      exerciseIds: ['ex-a'],
    });

    const copy = await gym.duplicateTemplate(source.id);

    expect(copy.name).toBe(
      `${'A'.repeat(RECORD_NAME_MAX_LENGTH - ' (Copy)'.length)} (Copy)`,
    );
    expect(copy.name.length).toBe(RECORD_NAME_MAX_LENGTH);
  });

  it('duplicates with draft overrides without changing the source', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const source = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });

    const copy = await gym.duplicateTemplate(source.id, {
      name: '  Custom Copy  ',
      exerciseIds: ['ex-b'],
    });

    expect(copy).toMatchObject({
      name: 'Custom Copy',
      exerciseIds: ['ex-b'],
      deletedAt: null,
    });
    expect(copy.id).not.toBe(source.id);
    expect(await gym.getTemplate(source.id)).toEqual(source);
  });

  it('validates duplicate overrides and requires a live source', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const source = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });

    await expect(
      gym.duplicateTemplate(source.id, { name: '   ' }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.duplicateTemplate(source.id, { exerciseIds: [] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.duplicateTemplate(source.id, { exerciseIds: ['missing'] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.duplicateTemplate(source.id, { exerciseIds: ['ex-a', 'ex-a'] }),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(gym.duplicateTemplate('missing')).rejects.toBeInstanceOf(
      GymNotFoundError,
    );

    await gym.softDeleteTemplate(source.id);
    await expect(
      gym.duplicateTemplate(source.id, { name: 'Deleted Copy' }),
    ).rejects.toBeInstanceOf(GymNotFoundError);
  });

  it('auto-assigns unused colors, cycles least-used, and frees deleted colors', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');

    const created = [];
    for (let index = 0; index < 8; index += 1) {
      created.push(
        await gym.createTemplate({
          name: `Day ${index + 1}`,
          exerciseIds: ['ex-a'],
        }),
      );
    }
    expect(created.map((template) => template.color)).toEqual([
      ...WORKOUT_COLORS,
      'rose',
    ]);

    await gym.softDeleteTemplate(created[1]!.id);
    const next = await gym.createTemplate({
      name: 'Reclaimed',
      exerciseIds: ['ex-a'],
    });
    expect(next.color).toBe('coral');
  });

  it('honors manual colors, copies them to sessions, and duplicates with a fresh color', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');

    const template = await gym.createTemplate({
      name: 'Push Day',
      color: 'violet',
      exerciseIds: ['ex-a'],
    });
    expect(template.color).toBe('violet');

    const duplicateOverride = await gym.createTemplate({
      name: 'Another Push',
      color: 'violet',
      exerciseIds: ['ex-a'],
    });
    expect(duplicateOverride.color).toBe('violet');

    const started = await gym.startSession(template.id);
    expect(started.color).toBe('violet');

    const recolored = await gym.updateTemplate(template.id, {
      name: 'Push Day',
      color: 'teal',
      exerciseIds: ['ex-a'],
    });
    expect(recolored.color).toBe('teal');
    expect((await gym.getActiveSession())!.color).toBe('violet');

    const kept = await gym.updateTemplate(template.id, {
      name: 'Push Day Renamed',
      exerciseIds: ['ex-a'],
    });
    expect(kept.color).toBe('teal');

    const copy = await gym.duplicateTemplate(template.id);
    expect(copy.color).toBe('rose');
  });

  it('breaks creation-order ties deterministically by template id', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const firstId = '00000000-0000-4000-8000-000000000201';
    const secondId = '00000000-0000-4000-8000-000000000202';
    const base = {
      color: 'rose' as const,
      exerciseIds: ['ex-a'],
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
      deletedAt: null,
    };
    await storage.gym.workoutTemplates.write(async (writer) => {
      await writer.put({ ...base, id: secondId, name: 'Second' });
      await writer.put({ ...base, id: firstId, name: 'First' });
    });

    expect((await gym.listTemplates()).map((entry) => entry.id)).toEqual([
      firstId,
      secondId,
    ]);
  });

  it('emits narrow write store lists for catalog, template, and start commands', async () => {
    const { storage, gym } = trackService();
    const events = collectWrites(storage);

    await gym.findOrCreateExercise('Scoped Press');
    const exerciseId = (await gym.listExercises())[0]!.id;
    const template = await gym.createTemplate({
      name: 'Scoped Day',
      exerciseIds: [exerciseId],
    });
    await gym.updateTemplate(template.id, {
      name: 'Scoped Day Updated',
      exerciseIds: [exerciseId],
    });
    const copy = await gym.duplicateTemplate(template.id);
    await gym.softDeleteTemplate(template.id);
    await gym.startSession(copy.id);

    expect(events).toEqual([
      { stores: ['exercises'], origin: 'local' },
      { stores: ['exercises', 'workoutTemplates'], origin: 'local' },
      { stores: ['exercises', 'workoutTemplates'], origin: 'local' },
      { stores: ['exercises', 'workoutTemplates'], origin: 'local' },
      { stores: ['workoutTemplates'], origin: 'local' },
      {
        stores: ['exercises', 'workoutTemplates', 'workoutSessions'],
        origin: 'local',
      },
    ]);
  });
});

describe('active session', () => {
  it('starts a snapshot and enforces a single active session', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const push = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a', 'ex-b'],
    });
    const pull = await gym.createTemplate({
      name: 'Pull Day',
      exerciseIds: ['ex-b'],
    });

    const first = await gym.startSession(push.id);
    expect(first).toMatchObject({
      templateId: push.id,
      name: 'Push Day',
      status: 'active',
      completedAt: null,
    });
    expect(first.exercises.map((entry) => entry.exerciseId)).toEqual([
      'ex-a',
      'ex-b',
    ]);
    expect(await gym.getActiveSession()).toEqual(first);

    const finished = await gym.finishSession();
    expect(finished.status).toBe('completed');
    expect(await gym.getActiveSession()).toBeNull();

    const second = await gym.startSession(pull.id);
    let conflict: unknown;
    try {
      await gym.startSession(push.id);
    } catch (error) {
      conflict = error;
    }
    expect(conflict).toBeInstanceOf(ActiveSessionExistsError);
    expect((conflict as ActiveSessionExistsError).activeSessionId).toBe(
      second.id,
    );
    expect(await gym.getActiveSession()).toEqual(second);
    const activeSessions = await storage.gym.workoutSessions.read((reader) =>
      reader.listByStatus('active'),
    );
    expect(activeSessions).toHaveLength(1);

    const replacement = await gym.startSession(push.id, {
      replaceActive: true,
    });
    expect(await gym.getActiveSession()).toEqual(replacement);
    expect(replacement.id).not.toBe(second.id);
    const completed = await gym.listCompletedSessions();
    expect(completed).toHaveLength(1);
    expect(completed[0]!.id).toBe(finished.id);
  });

  it('cancels the active session without recording history', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const setId = started.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(setId, 100);
    await gym.setSessionSetReps(setId, 5);

    const cancelled = await gym.cancelSession();

    expect(cancelled.id).toBe(started.id);
    expect(await gym.getActiveSession()).toBeNull();
    expect(await gym.listCompletedSessions()).toEqual([]);
    expect(
      await storage.gym.workoutSessions.read((reader) =>
        reader.get(started.id),
      ),
    ).toBeNull();
    await expect(gym.cancelSession()).rejects.toBeInstanceOf(GymNotFoundError);
  });

  it('keeps templates unchanged by session edits and isolates session snapshots', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const session = await gym.startSession(template.id);
    const originalTemplate = await storage.gym.workoutTemplates.read((reader) =>
      reader.get(template.id),
    );

    const setId = session.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(setId, 100);
    await gym.setSessionSetReps(setId, 5);
    await gym.addDropSet(setId);
    const added = await gym.addSessionExercise('ex-b');
    await gym.moveSessionExercise(added.exercises[1]!.id, 0);
    const afterSessionEdits = await storage.gym.workoutTemplates.read(
      (reader) => reader.get(template.id),
    );
    expect(afterSessionEdits).toEqual(originalTemplate);

    await gym.updateTemplate(template.id, {
      name: 'Renamed',
      exerciseIds: ['ex-b'],
    });
    await gym.softDeleteTemplate(template.id);
    const finished = await gym.finishSession();
    const loaded = await storage.gym.workoutSessions.read((reader) =>
      reader.get(finished.id),
    );

    expect(loaded!.name).toBe('Push Day');
    expect(loaded!.templateId).toBe(template.id);
    expect(loaded!.exercises.map((entry) => entry.exerciseId)).toEqual([
      'ex-b',
      'ex-a',
    ]);
  });
});

describe('session editing', () => {
  it('scopes session edits to workout sessions and add exercise to both stores', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const placeholderId = started.exercises[0]!.sets[0]!.id;
    const events = collectWrites(storage);
    const exercisesRead = vi.spyOn(storage.gym.exercises, 'read');

    await gym.setSessionSetWeight(placeholderId, 100);
    await gym.setSessionSetReps(placeholderId, 5);
    const withDrop = await gym.addDropSet(placeholderId);
    const dropId = withDrop.exercises[0]!.sets[1]!.id;
    await gym.removeSessionSet(dropId);
    const withExercise = await gym.addSessionExercise('ex-b');
    await gym.removeSessionExercise(withExercise.exercises[1]!.id);
    await gym.finishSession();

    expect(exercisesRead).not.toHaveBeenCalled();
    expect(events).toEqual([
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['exercises', 'workoutSessions'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
    ]);
  });

  it('commits set values atomically in a single write', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const setId = started.exercises[0]!.sets[0]!.id;
    const events = collectWrites(storage);

    const filled = await gym.setSessionSetValues(setId, {
      weight: 100,
      reps: 5,
    });

    expect(events).toEqual([{ stores: ['workoutSessions'], origin: 'local' }]);
    expect(filled.exercises[0]!.sets).toHaveLength(2);
    expect(filled.exercises[0]!.sets[0]).toMatchObject({
      id: setId,
      weight: 100,
      reps: 5,
    });

    await expect(
      gym.setSessionSetValues(setId, { weight: 80, reps: -1 }),
    ).rejects.toBeInstanceOf(GymValidationError);
    expect(events).toHaveLength(1);
    expect((await gym.getActiveSession())!.exercises[0]!.sets[0]).toMatchObject(
      { weight: 100, reps: 5 },
    );
  });

  it('edits sets, orders drops, removes sets, and cleans up on finish', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const template = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const started = await gym.startSession(template.id);
    const placeholderId = started.exercises[0]!.sets[0]!.id;

    const weighted = await gym.setSessionSetWeight(placeholderId, 100);
    expect(weighted.exercises[0]!.sets).toHaveLength(1);
    expect(weighted.exercises[0]!.sets[0]!.id).toBe(placeholderId);
    const withReps = await gym.setSessionSetReps(placeholderId, 5);
    expect(withReps.exercises[0]!.sets).toHaveLength(2);
    const trailingId = withReps.exercises[0]!.sets[1]!.id;

    const withDrop = await gym.addDropSet(placeholderId);
    const dropId = withDrop.exercises[0]!.sets[1]!.id;
    expect(withDrop.exercises[0]!.sets.map((entry) => entry.id)).toEqual([
      placeholderId,
      dropId,
      trailingId,
    ]);
    expect(withDrop.exercises[0]!.sets[1]).toMatchObject({
      parentSetId: placeholderId,
      weight: null,
      reps: null,
    });

    const trailingWeighted = await gym.setSessionSetWeight(trailingId, 50);
    expect(trailingWeighted.exercises[0]!.sets).toHaveLength(3);
    const filledTrailing = await gym.setSessionSetReps(trailingId, 8);
    expect(filledTrailing.exercises[0]!.sets).toHaveLength(4);
    const nextPlaceholderId = filledTrailing.exercises[0]!.sets[3]!.id;

    const withoutDrop = await gym.removeSessionSet(dropId);
    expect(withoutDrop.exercises[0]!.sets).toHaveLength(3);

    const withSecondDrop = await gym.addDropSet(trailingId);
    const secondDropId = withSecondDrop.exercises[0]!.sets[2]!.id;
    expect(secondDropId).not.toBe(dropId);
    const withoutTrailingParent = await gym.removeSessionSet(trailingId);
    expect(
      withoutTrailingParent.exercises[0]!.sets.map((entry) => entry.id),
    ).toEqual([placeholderId, nextPlaceholderId]);
    await expect(
      gym.removeSessionSet(nextPlaceholderId),
    ).rejects.toBeInstanceOf(GymValidationError);
    await expect(
      gym.setSessionSetWeight(placeholderId, -5),
    ).rejects.toBeInstanceOf(GymValidationError);

    await expect(gym.addSessionExercise('ex-a')).rejects.toBeInstanceOf(
      GymValidationError,
    );
    await expect(gym.addSessionExercise('missing')).rejects.toBeInstanceOf(
      GymNotFoundError,
    );
    const withExercise = await gym.addSessionExercise('ex-b');
    expect(withExercise.exercises.map((entry) => entry.exerciseId)).toEqual([
      'ex-a',
      'ex-b',
    ]);
    const removedExercise = await gym.removeSessionExercise(
      withExercise.exercises[1]!.id,
    );
    expect(removedExercise.exercises).toHaveLength(1);
    const withSecond = await gym.addSessionExercise('ex-b');
    const movedExercise = await gym.moveSessionExercise(
      withSecond.exercises[1]!.id,
      0,
    );
    expect(movedExercise.exercises.map((entry) => entry.exerciseId)).toEqual([
      'ex-b',
      'ex-a',
    ]);
    await expect(gym.moveSessionExercise('missing', 0)).rejects.toBeInstanceOf(
      GymNotFoundError,
    );
    await expect(
      gym.moveSessionExercise(movedExercise.exercises[0]!.id, 5),
    ).rejects.toBeInstanceOf(GymValidationError);
    await gym.moveSessionExercise(movedExercise.exercises[0]!.id, 1);

    const finished = await gym.finishSession();
    expect(finished.status).toBe('completed');
    expect(finished.exercises[0]!.sets.map((entry) => entry.id)).toEqual([
      placeholderId,
    ]);
    expect(await gym.getActiveSession()).toBeNull();
    await expect(
      gym.setSessionSetWeight(placeholderId, 10),
    ).rejects.toBeInstanceOf(GymNotFoundError);
  });
});

describe('history', () => {
  it('orders completed sessions and prefers non-empty working sets', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    await addExercise(storage, 'ex-b', 'Exercise B');
    const push = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const other = await gym.createTemplate({
      name: 'Other Day',
      exerciseIds: ['ex-b'],
    });

    const firstStart = await gym.startSession(push.id);
    const firstSetId = firstStart.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(firstSetId, 100);
    await gym.setSessionSetReps(firstSetId, 5);
    const firstFinished = await gym.finishSession();

    const secondStart = await gym.startSession(push.id);
    const secondSetId = secondStart.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(secondSetId, 50);
    await gym.setSessionSetReps(secondSetId, 5);
    const secondDrop = await gym.addDropSet(secondSetId);
    const dropId = secondDrop.exercises[0]!.sets[1]!.id;
    await gym.setSessionSetWeight(dropId, 30);
    await gym.setSessionSetReps(dropId, 8);
    await gym.setSessionSetWeight(secondSetId, null);
    await gym.setSessionSetReps(secondSetId, null);
    const secondFinished = await gym.finishSession();

    const otherStart = await gym.startSession(other.id);
    const otherSetId = otherStart.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(otherSetId, 40);
    await gym.setSessionSetReps(otherSetId, 10);
    const otherFinished = await gym.finishSession();

    const completed = await gym.listCompletedSessions();
    expect(completed.map((session) => session.id)).toEqual([
      otherFinished.id,
      secondFinished.id,
      firstFinished.id,
    ]);

    const pushPerformance = await gym.getLastPerformance('ex-a');
    expect(pushPerformance).toMatchObject({
      sessionId: firstFinished.id,
      sessionName: 'Push Day',
    });
    expect(pushPerformance!.sets).toHaveLength(1);
    expect(pushPerformance!.sets[0]).toMatchObject({ weight: 100, reps: 5 });
    expect(await gym.getLastPerformance('ex-b')).toMatchObject({
      sessionId: otherFinished.id,
    });
    expect(await gym.getLastPerformance('missing')).toBeNull();
  });

  it('soft-deletes a completed session and falls back to the prior performance', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const push = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });

    const firstStart = await gym.startSession(push.id);
    const firstSetId = firstStart.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(firstSetId, 100);
    await gym.setSessionSetReps(firstSetId, 5);
    const first = await gym.finishSession();

    const secondStart = await gym.startSession(push.id);
    const secondSetId = secondStart.exercises[0]!.sets[0]!.id;
    await gym.setSessionSetWeight(secondSetId, 50);
    await gym.setSessionSetReps(secondSetId, 5);
    const second = await gym.finishSession();

    const deleted = await gym.deleteCompletedSession(second.id);

    expect(deleted.deletedAt).not.toBeNull();
    expect(deleted.updatedAt).toBe(deleted.deletedAt);
    expect(
      (await gym.listCompletedSessions()).map((entry) => entry.id),
    ).toEqual([first.id]);
    expect(await gym.getLastPerformance('ex-a')).toMatchObject({
      sessionId: first.id,
    });
    const stored = await storage.gym.workoutSessions.read((reader) =>
      reader.get(second.id),
    );
    expect(stored?.deletedAt).toBe(deleted.deletedAt);
    await expect(gym.deleteCompletedSession(second.id)).rejects.toBeInstanceOf(
      GymNotFoundError,
    );
    await expect(gym.deleteCompletedSession('missing')).rejects.toBeInstanceOf(
      GymNotFoundError,
    );
  });

  it('rejects deleting an active session', async () => {
    const { storage, gym } = trackService();
    await addExercise(storage, 'ex-a', 'Exercise A');
    const push = await gym.createTemplate({
      name: 'Push Day',
      exerciseIds: ['ex-a'],
    });
    const active = await gym.startSession(push.id);

    await expect(gym.deleteCompletedSession(active.id)).rejects.toBeInstanceOf(
      GymNotFoundError,
    );
    expect(await gym.getActiveSession()).not.toBeNull();
  });
});
