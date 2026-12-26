import 'fake-indexeddb/auto';
import {
  STORAGE_SNAPSHOT_VERSION,
  normalizeExerciseName,
} from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_EXERCISES } from '../../core/gym';
import type { Storage } from '../../core/storage';
import { createAppDatabase } from '../../core/storage/indexed-db/database';
import { createStorageFromDatabase } from '../../core/storage/indexed-db/storage';
import {
  StorageUnavailableError,
  createRuntime,
  ensureStorageReady,
  getBrowserStorage,
  prepareRuntime,
} from './runtime';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorage(): Storage {
  const name = `twig-lift-runtime-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return storage;
}

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('storage runtime', () => {
  it('throws StorageUnavailableError when indexedDB is undefined or null', () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(() => getBrowserStorage()).toThrow(StorageUnavailableError);
    expect(() => createRuntime()).toThrow(StorageUnavailableError);

    vi.stubGlobal('indexedDB', null);
    expect(() => getBrowserStorage()).toThrow(StorageUnavailableError);
  });

  it('returns a stable browser runtime singleton', () => {
    const first = getBrowserStorage();
    const second = getBrowserStorage();

    expect(second).toBe(first);
    expect(second.storage).toBe(first.storage);
    expect(second.account).toBe(first.account);
    expect(second.gym).toBe(first.gym);
    expect(second.snapshot).toBe(first.snapshot);
  });

  it('wires the snapshot service to the injected storage factory result', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    const timestamp = storage.clock.nextTimestamp();
    const exercise = {
      id: 'runtime-exercise',
      name: 'Runtime Exercise',
      nameKey: normalizeExerciseName('Runtime Exercise'),
      isCustom: true,
      trackingType: 'weight_reps' as const,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await storage.gym.exercises.write((writer) => writer.put(exercise));
    const account = await runtime.account.create({ name: 'Runtime User' });
    const exported = await runtime.snapshot.exportLocal();

    expect(runtime.storage).toBe(storage);
    expect(
      await runtime.storage.gym.exercises.read((reader) =>
        reader.get(exercise.id),
      ),
    ).toEqual(exercise);
    expect(await runtime.gym.listExercises()).toEqual([exercise]);
    expect(await runtime.account.findByName('runtime user')).toEqual(account);
    expect(exported.version).toBe(STORAGE_SNAPSHOT_VERSION);
    expect(exported.exercises).toEqual([exercise]);
    expect(exported.workoutTemplates).toEqual([]);
    expect(exported.workoutSessions).toEqual([]);
    expect(exported.exportedAt).toEqual(expect.any(String));
  });

  it('resolves ensureStorageReady after probing storage and seeding the catalog', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);

    await expect(ensureStorageReady(runtime)).resolves.toBeUndefined();

    const exercises = await storage.gym.exercises.read((reader) =>
      reader.list(),
    );
    expect(exercises).toHaveLength(BUILT_IN_EXERCISES.length);
    expect(exercises.every((exercise) => !exercise.isCustom)).toBe(true);
    expect(await runtime.gym.listExercises()).toHaveLength(
      BUILT_IN_EXERCISES.length,
    );
  });

  it('bootstraps identity only after storage is ready and the catalog is seeded', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    let exerciseCountAtBootstrap = -1;
    let bootstrappedAccountName: string | null = null;

    await prepareRuntime(runtime, async (accounts) => {
      exerciseCountAtBootstrap = (
        await storage.gym.exercises.read((reader) => reader.list())
      ).length;
      const account = await accounts.create({ name: 'Early User' });
      bootstrappedAccountName = account.name;
    });

    expect(exerciseCountAtBootstrap).toBe(BUILT_IN_EXERCISES.length);
    expect(bootstrappedAccountName).toBe('Early User');
    expect(await runtime.account.findByName('early user')).toMatchObject({
      name: 'Early User',
    });
  });

  it('does not bootstrap identity when storage is unavailable and propagates bootstrap failures', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    const startIdentity = vi.fn(async () => undefined);
    vi.spyOn(storage.gym, 'read').mockRejectedValueOnce(
      new Error('IndexedDB open failed'),
    );

    await expect(prepareRuntime(runtime, startIdentity)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
    expect(startIdentity).not.toHaveBeenCalled();

    const failure = new Error('identity failed');
    await expect(
      prepareRuntime(runtime, async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
  });

  it('wraps storage probe read failures in StorageUnavailableError', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    vi.spyOn(storage.gym, 'read').mockRejectedValue(
      new Error('IndexedDB open failed'),
    );

    await expect(ensureStorageReady(runtime)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });

  it('wraps catalog seeding failures in StorageUnavailableError', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    vi.spyOn(storage.gym.exercises, 'write').mockRejectedValue(
      new Error('IndexedDB write failed'),
    );

    await expect(ensureStorageReady(runtime)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });

  it('rejects ensureStorageReady when indexedDB is unavailable', async () => {
    const runtime = createRuntime(() => trackStorage());
    vi.stubGlobal('indexedDB', undefined);

    await expect(ensureStorageReady(runtime)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });
});
