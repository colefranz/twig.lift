import 'fake-indexeddb/auto';
import {
  normalizeExerciseName,
  STORAGE_SNAPSHOT_VERSION,
  type ExerciseRecord,
  type StorageSnapshot,
  type WorkoutTemplate,
} from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import type { Storage, StorageWriteEvent } from '../storage';
import { createAppDatabase } from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import { createSnapshotService } from './snapshot';
import { createSnapshotSyncPort } from './sync-port';

const TIMESTAMP = '2026-12-01T09:00:00.000Z';
const EXERCISE_ID = '00000000-0000-4000-8000-000000000001';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000002';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorage(): {
  storage: Storage;
  events: StorageWriteEvent[];
} {
  const name = `twig-lift-sync-port-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return { storage, events };
}

function exercise(id: string, name: string): ExerciseRecord {
  return {
    id,
    name,
    nameKey: normalizeExerciseName(name),
    isCustom: false,
    trackingType: 'weight_reps',
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

function template(id: string, name: string): WorkoutTemplate {
  return {
    id,
    name,
    color: 'rose',
    exerciseIds: [EXERCISE_ID],
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
  };
}

function snapshot(overrides: Partial<StorageSnapshot> = {}): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-12-01T09:30:00.000Z',
    exercises: [],
    workoutTemplates: [],
    workoutSessions: [],
    ...overrides,
  };
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('snapshot sync port', () => {
  it('applies remote snapshots without emitting a local-origin write', async () => {
    const { storage, events } = trackStorage();
    const service = createSnapshotService(storage);
    const port = createSnapshotSyncPort(service);
    const incoming = snapshot({
      exercises: [exercise(EXERCISE_ID, 'Bench Press')],
      workoutTemplates: [template(TEMPLATE_ID, 'Push Day')],
    });

    await port.applyRemote(incoming);

    expect(events).toEqual([
      {
        stores: ['exercises', 'workoutTemplates', 'workoutSessions'],
        origin: 'remote',
      },
    ]);
    await expect(service.exportLocal()).resolves.toMatchObject({
      exercises: incoming.exercises,
      workoutTemplates: incoming.workoutTemplates,
      workoutSessions: incoming.workoutSessions,
    });
  });

  it('delegates validation, projection, reconciliation, and equality', async () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const port = createSnapshotSyncPort(service);
    const first = snapshot({
      exercises: [exercise(EXERCISE_ID, 'Bench Press')],
    });
    const second = snapshot({
      exercises: [exercise(EXERCISE_ID, 'Bench Press')],
      workoutTemplates: [template(TEMPLATE_ID, 'Push Day')],
    });

    expect(port.validate(first)).toEqual(service.validate(first));
    expect(port.normalize(first)).toEqual(service.normalize(first));
    expect(port.equal(first, service.normalize(first))).toBe(true);
    expect(port.reconcile(first, second)).toEqual(
      service.reconcile(first, second),
    );
    expect(port.projectForTransport(first, { carriesSecrets: false })).toEqual(
      service.keyPolicy.forTransport(first, { carriesSecrets: false }),
    );
  });
});
