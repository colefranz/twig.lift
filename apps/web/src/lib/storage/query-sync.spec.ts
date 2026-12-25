import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { STORAGE_SNAPSHOT_VERSION } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { createAppDatabase } from '../../core/storage/indexed-db/database';
import { createStorageFromDatabase } from '../../core/storage/indexed-db/storage';
import { V1_GYM_FIXTURE } from '../../core/storage/indexed-db/v1-fixture';
import {
  invalidatesGymOnSnapshotApplied,
  invalidatesGymOnWrite,
} from './query-sync';

const cleanups: Array<() => Promise<void>> = [];

const fixtureExercise = V1_GYM_FIXTURE.exercises[0]!;
const fixtureTemplate = V1_GYM_FIXTURE.workoutTemplates[0]!;

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorage(): Storage {
  const name = `twig-lift-query-sync-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return storage;
}

function trackQueryClient() {
  const queryClient = new QueryClient();
  cleanups.push(async () => {
    queryClient.clear();
  });
  return {
    queryClient,
    invalidate: vi.spyOn(queryClient, 'invalidateQueries'),
  };
}

function makeSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-12-12T09:00:00.000Z',
    exercises: [...V1_GYM_FIXTURE.exercises],
    workoutTemplates: [...V1_GYM_FIXTURE.workoutTemplates],
    workoutSessions: [...V1_GYM_FIXTURE.workoutSessions],
    ...overrides,
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('invalidatesGymOnWrite', () => {
  it('invalidates gym queries on local gym writes', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    await storage.gym.exercises.write((writer) => writer.put(fixtureExercise));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['gym'] });
  });

  it('invalidates on local snapshot replacement but ignores remote replacements', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    await storage.snapshot.replaceAll(
      {
        exercises: [fixtureExercise],
        workoutTemplates: [],
        workoutSessions: [],
      },
      { origin: 'remote' },
    );
    expect(invalidate).not.toHaveBeenCalled();

    await storage.snapshot.replaceAll({
      exercises: [fixtureExercise],
      workoutTemplates: [fixtureTemplate],
      workoutSessions: [],
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['gym'] });
  });

  it('stops invalidating after unsubscribe', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    const unsubscribe = invalidatesGymOnWrite(storage, queryClient);

    unsubscribe();
    await storage.gym.exercises.write((writer) => writer.put(fixtureExercise));

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('invalidatesGymOnSnapshotApplied', () => {
  it('invalidates once when a snapshot is applied and ignores local writes', async () => {
    const storage = trackStorage();
    const service = createSnapshotService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);
    invalidatesGymOnSnapshotApplied(service, queryClient);

    await storage.gym.exercises.write((writer) => writer.put(fixtureExercise));
    expect(invalidate).toHaveBeenCalledTimes(1);

    invalidate.mockClear();
    await service.apply(
      makeSnapshot({
        exercises: [...V1_GYM_FIXTURE.exercises],
        workoutTemplates: [],
        workoutSessions: [],
      }),
    );

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['gym'] });
  });

  it('stops invalidating after unsubscribe', async () => {
    const storage = trackStorage();
    const service = createSnapshotService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    const unsubscribe = invalidatesGymOnSnapshotApplied(service, queryClient);

    unsubscribe();
    await service.apply(
      makeSnapshot({
        workoutTemplates: [],
        workoutSessions: [],
      }),
    );

    expect(invalidate).not.toHaveBeenCalled();
  });
});
