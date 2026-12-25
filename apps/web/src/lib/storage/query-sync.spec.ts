import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { STORAGE_SNAPSHOT_VERSION } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGymService } from '../../core/gym/service';
import { createSnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { createAppDatabase } from '../../core/storage/indexed-db/database';
import { createStorageFromDatabase } from '../../core/storage/indexed-db/storage';
import { V1_GYM_FIXTURE } from '../../core/storage/indexed-db/v1-fixture';
import { V2_ACCOUNT_FIXTURE } from '../../core/storage/indexed-db/v2-fixture';
import { gymKeys } from './query-keys';
import {
  invalidatesGymOnSnapshotApplied,
  invalidatesGymOnWrite,
  queryKeysForStores,
} from './query-sync';

const cleanups: Array<() => Promise<void>> = [];

const fixtureExercise = V1_GYM_FIXTURE.exercises[0]!;
const fixtureTemplate = V1_GYM_FIXTURE.workoutTemplates[0]!;
const fixtureSession = V1_GYM_FIXTURE.workoutSessions[0]!;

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

async function seedFixture(storage: Storage): Promise<void> {
  await storage.gym.write(async (writer) => {
    for (const exercise of V1_GYM_FIXTURE.exercises) {
      await writer.exercises.put(exercise);
    }
    for (const template of V1_GYM_FIXTURE.workoutTemplates) {
      await writer.workoutTemplates.put(template);
    }
    for (const session of V1_GYM_FIXTURE.workoutSessions) {
      await writer.workoutSessions.put(session);
    }
  });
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

describe('queryKeysForStores', () => {
  it('maps touched stores to their relevant query keys', () => {
    expect(queryKeysForStores(['exercises'])).toEqual([
      gymKeys.exercises,
      gymKeys.lastPerformance,
    ]);
    expect(queryKeysForStores(['workoutTemplates'])).toEqual([
      gymKeys.templates,
    ]);
    expect(queryKeysForStores(['workoutSessions'])).toEqual([
      gymKeys.activeSession,
      gymKeys.completedSessions,
      gymKeys.lastPerformance,
    ]);
    expect(queryKeysForStores(['accounts'])).toEqual([]);
  });
});

describe('invalidatesGymOnWrite', () => {
  it('invalidates the keys for an exercises write', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    await storage.gym.exercises.write((writer) => writer.put(fixtureExercise));

    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: gymKeys.exercises });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.lastPerformance,
    });
  });

  it('invalidates the keys for template and session writes', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    await storage.gym.workoutTemplates.write((writer) =>
      writer.put(fixtureTemplate),
    );
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: gymKeys.templates });

    invalidate.mockClear();
    await storage.gym.workoutSessions.write((writer) =>
      writer.put(fixtureSession),
    );
    expect(invalidate).toHaveBeenCalledTimes(3);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.activeSession,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.completedSessions,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.lastPerformance,
    });
  });

  it('invalidates all slices on local snapshot replacement and ignores remote', async () => {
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
    expect(invalidate).toHaveBeenCalledTimes(5);
    for (const queryKey of [
      gymKeys.exercises,
      gymKeys.templates,
      gymKeys.activeSession,
      gymKeys.completedSessions,
      gymKeys.lastPerformance,
    ]) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey });
    }
  });

  it('ignores account writes', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    await storage.account.write((writer) => writer.put(V2_ACCOUNT_FIXTURE));

    expect(invalidate).not.toHaveBeenCalled();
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

describe('gym service write invalidation', () => {
  it('invalidates only session slices for session edits and templates for deletes', async () => {
    const storage = trackStorage();
    await seedFixture(storage);
    const service = createGymService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnWrite(storage, queryClient);

    const activeSetId = fixtureSession.exercises[0]!.sets[0]!.id;
    await service.setSessionSetWeight(activeSetId, 100);

    expect(invalidate).toHaveBeenCalledTimes(3);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.activeSession,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.completedSessions,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: gymKeys.lastPerformance,
    });

    invalidate.mockClear();
    await service.softDeleteTemplate(fixtureTemplate.id);

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: gymKeys.templates });
  });
});

describe('invalidatesGymOnSnapshotApplied', () => {
  it('invalidates all gym queries once when a snapshot is applied', async () => {
    const storage = trackStorage();
    const service = createSnapshotService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesGymOnSnapshotApplied(service, queryClient);

    await storage.gym.exercises.write((writer) => writer.put(fixtureExercise));
    expect(invalidate).not.toHaveBeenCalled();

    await service.apply(
      makeSnapshot({
        exercises: [...V1_GYM_FIXTURE.exercises],
        workoutTemplates: [],
        workoutSessions: [],
      }),
    );

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: gymKeys.all });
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
