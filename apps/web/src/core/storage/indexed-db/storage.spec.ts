import 'fake-indexeddb/auto';
import { normalizeExerciseName, type ExerciseRecord } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SnapshotContents, Storage, StorageWriteEvent } from '../ports';
import {
  DATABASE_NAME,
  createAppDatabase,
  type AppDatabaseOptions,
} from './database';
import { createIndexedDbStorage, createStorageFromDatabase } from './storage';
import { V1_GYM_FIXTURE } from './v1-fixture';
import { V2_ACCOUNT_FIXTURE } from './v2-fixture';

const cleanups: Array<() => Promise<void>> = [];

const GYM_STORE_NAMES = [
  'exercises',
  'workoutTemplates',
  'workoutSessions',
] as const;

function databaseName(): string {
  return `twig-lift-storage-test-${crypto.randomUUID()}`;
}

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorageWithDatabase(options: AppDatabaseOptions = {}) {
  const name = databaseName();
  const database = createAppDatabase({ ...options, databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return { database, storage };
}

function trackStorage(options: AppDatabaseOptions = {}): Storage {
  return trackStorageWithDatabase(options).storage;
}

function collectWrites(storage: Storage): StorageWriteEvent[] {
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return events;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

const customExercise = V1_GYM_FIXTURE.exercises[0]!;
const builtInExercise = V1_GYM_FIXTURE.exercises[1]!;
const liveTemplate = V1_GYM_FIXTURE.workoutTemplates[0]!;
const deletedTemplate = V1_GYM_FIXTURE.workoutTemplates[1]!;
const activeSession = V1_GYM_FIXTURE.workoutSessions[0]!;
const completedSession = V1_GYM_FIXTURE.workoutSessions[1]!;

async function writeGymFixture(
  storage: Storage,
  contents: SnapshotContents = V1_GYM_FIXTURE,
): Promise<void> {
  await storage.gym.write(async (writer) => {
    for (const exercise of contents.exercises) {
      await writer.exercises.put(exercise);
    }
    for (const template of contents.workoutTemplates) {
      await writer.workoutTemplates.put(template);
    }
    for (const session of contents.workoutSessions) {
      await writer.workoutSessions.put(session);
    }
  });
}

const EMPTY_CONTENTS: SnapshotContents = {
  exercises: [],
  workoutTemplates: [],
  workoutSessions: [],
};

const ALL_STORES_EVENT = {
  stores: [...GYM_STORE_NAMES],
  origin: 'local',
} as const;

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('indexed-db storage', () => {
  it('round-trips gym records and indexes through read and write', async () => {
    const storage = trackStorage();
    await writeGymFixture(storage);

    const result = await storage.gym.read(async (reader) => ({
      exercises: await reader.exercises.list(),
      custom: await reader.exercises.get(customExercise.id),
      byNameKey: await reader.exercises.getByNameKey(
        normalizeExerciseName('Fixture Curl'),
      ),
      missing: await reader.exercises.get('missing'),
      templates: await reader.workoutTemplates.list(),
      template: await reader.workoutTemplates.get(liveTemplate.id),
      sessions: await reader.workoutSessions.list(),
      active: await reader.workoutSessions.listByStatus('active'),
      byStarted: await reader.workoutSessions.listByStarted(),
    }));

    expect(result.exercises).toEqual(V1_GYM_FIXTURE.exercises);
    expect(result.custom).toEqual(customExercise);
    expect(result.byNameKey).toEqual(customExercise);
    expect(result.missing).toBeNull();
    expect(result.templates).toEqual(V1_GYM_FIXTURE.workoutTemplates);
    expect(result.template).toEqual(liveTemplate);
    expect(result.sessions).toEqual(V1_GYM_FIXTURE.workoutSessions);
    expect(result.active).toEqual([activeSession]);
    expect(result.byStarted).toEqual([completedSession, activeSession]);

    await storage.gym.workoutSessions.write((writer) =>
      writer.delete(activeSession.id),
    );
    expect(
      await storage.gym.workoutSessions.read((reader) =>
        reader.listByStatus('active'),
      ),
    ).toEqual([]);
  });

  it('round-trips account records and indexes through the account store', async () => {
    const storage = trackStorage();
    await storage.account.write((writer) => writer.put(V2_ACCOUNT_FIXTURE));

    const result = await storage.account.read(async (reader) => ({
      accounts: await reader.list(),
      byId: await reader.get(V2_ACCOUNT_FIXTURE.id),
      byNameKey: await reader.getByNameKey(V2_ACCOUNT_FIXTURE.nameKey),
      missing: await reader.get('missing'),
    }));

    expect(result.accounts).toEqual([V2_ACCOUNT_FIXTURE]);
    expect(result.byId).toEqual(V2_ACCOUNT_FIXTURE);
    expect(result.byNameKey).toEqual(V2_ACCOUNT_FIXTURE);
    expect(result.missing).toBeNull();
  });

  it('scopes writes to their store for accurate onWrite events', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await storage.gym.exercises.write((writer) => writer.put(customExercise));
    await storage.gym.workoutTemplates.write((writer) =>
      writer.put(liveTemplate),
    );
    await storage.gym.workoutSessions.write((writer) =>
      writer.put(activeSession),
    );
    await storage.account.write((writer) => writer.put(V2_ACCOUNT_FIXTURE));

    expect(events).toEqual([
      { stores: ['exercises'], origin: 'local' },
      { stores: ['workoutTemplates'], origin: 'local' },
      { stores: ['workoutSessions'], origin: 'local' },
      { stores: ['accounts'], origin: 'local' },
    ]);
    expect(
      await storage.gym.exercises.read((reader) =>
        reader.get(customExercise.id),
      ),
    ).toEqual(customExercise);
    expect(
      await storage.gym.workoutTemplates.read((reader) =>
        reader.get(liveTemplate.id),
      ),
    ).toEqual(liveTemplate);
    expect(
      await storage.gym.workoutSessions.read((reader) =>
        reader.get(activeSession.id),
      ),
    ).toEqual(activeSession);
  });

  it('scopes selected multi-store transactions and emits those stores', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await storage.gym
      .scope(['exercises', 'workoutTemplates'])
      .write(async (writer) => {
        await writer.exercises.put(customExercise);
        await writer.workoutTemplates.put(liveTemplate);
      });

    expect(events).toEqual([
      { stores: ['exercises', 'workoutTemplates'], origin: 'local' },
    ]);
    const result = await storage.gym
      .scope(['exercises', 'workoutTemplates'])
      .read(async (reader) => ({
        exercise: await reader.exercises.get(customExercise.id),
        template: await reader.workoutTemplates.get(liveTemplate.id),
      }));
    expect(result).toEqual({
      exercise: customExercise,
      template: liveTemplate,
    });
  });

  it('rejects malformed puts without writing or notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    const malformed = {
      ...customExercise,
      createdAt: 'yesterday',
    } as unknown as ExerciseRecord;

    await expect(
      storage.gym.exercises.write((writer) => writer.put(malformed)),
    ).rejects.toThrow();

    expect(await storage.gym.exercises.read((reader) => reader.list())).toEqual(
      [],
    );
    expect(events).toEqual([]);
  });

  it('rejects malformed snapshots without replacing stored records or notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    await storage.gym.exercises.write((writer) => writer.put(customExercise));
    const malformed = {
      ...customExercise,
      updatedAt: 'not-a-date',
    } as unknown as ExerciseRecord;

    await expect(
      storage.snapshot.replaceAll({
        exercises: [malformed],
        workoutTemplates: [liveTemplate],
        workoutSessions: [],
      }),
    ).rejects.toThrow();

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [customExercise],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([{ stores: ['exercises'], origin: 'local' }]);
  });

  it('rolls back failed gym writes atomically without notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await expect(
      storage.gym.write(async (writer) => {
        await writer.exercises.put(customExercise);
        await writer.workoutTemplates.put(liveTemplate);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await storage.snapshot.readAll()).toEqual(EMPTY_CONTENTS);
    expect(events).toEqual([]);
  });

  it('notifies once per committed write and never for reads or rollbacks', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await writeGymFixture(storage);
    expect(events).toEqual([ALL_STORES_EVENT]);

    await storage.gym.read((reader) => reader.exercises.list());
    await storage.snapshot.readAll();
    await storage.gym
      .write(async (writer) => {
        await writer.exercises.put({
          ...customExercise,
          id: '44444444-4444-4444-8444-444444444444',
          name: 'Rollback exercise',
          nameKey: normalizeExerciseName('Rollback exercise'),
        });
        throw new Error('rollback');
      })
      .catch(() => undefined);

    expect(events).toEqual([ALL_STORES_EVENT]);
  });

  it('exposes an injected monotonic clock reflected in records', async () => {
    const fixed = new Date('2026-12-01T10:00:00.000Z');
    const fixedId = '33333333-3333-4333-8333-333333333333';
    const storage = trackStorage({
      now: () => fixed,
      createId: () => fixedId,
    });
    const exercise: ExerciseRecord = {
      id: storage.clock.createId(),
      name: 'Clock exercise',
      nameKey: normalizeExerciseName('Clock exercise'),
      isCustom: true,
      createdAt: storage.clock.nextTimestamp(),
      updatedAt: storage.clock.nextTimestamp(),
    };

    await storage.gym.exercises.write((writer) => writer.put(exercise));

    expect(storage.clock.now()).toEqual(fixed);
    expect(exercise.createdAt).toBe('2026-12-01T10:00:00.000Z');
    expect(exercise.updatedAt).toBe('2026-12-01T10:00:00.001Z');
    expect(
      await storage.gym.exercises.read((reader) => reader.get(fixedId)),
    ).toEqual(exercise);
  });

  it('replaces snapshot contents across all stores and preserves tombstones', async () => {
    const storage = trackStorage();
    const stale: ExerciseRecord = {
      ...customExercise,
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Stale exercise',
      nameKey: normalizeExerciseName('Stale exercise'),
      updatedAt: '2026-01-04T00:00:00.000Z',
    };

    await writeGymFixture(storage);
    await storage.gym.exercises.write((writer) => writer.put(stale));
    await storage.snapshot.replaceAll({
      exercises: [builtInExercise],
      workoutTemplates: [deletedTemplate],
      workoutSessions: [completedSession],
    });

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [builtInExercise],
      workoutTemplates: [deletedTemplate],
      workoutSessions: [completedSession],
    });
    const lookups = await storage.gym.read(async (reader) => ({
      custom: await reader.exercises.get(customExercise.id),
      stale: await reader.exercises.get(stale.id),
      liveTemplate: await reader.workoutTemplates.get(liveTemplate.id),
      deletedTemplate: await reader.workoutTemplates.get(deletedTemplate.id),
      activeSession: await reader.workoutSessions.get(activeSession.id),
      completedSession: await reader.workoutSessions.get(completedSession.id),
    }));

    expect(lookups).toEqual({
      custom: null,
      stale: null,
      liveTemplate: null,
      deletedTemplate,
      activeSession: null,
      completedSession,
    });
  });

  it('excludes accounts from snapshots and preserves them across replacement', async () => {
    const storage = trackStorage();
    await storage.account.write((writer) => writer.put(V2_ACCOUNT_FIXTURE));
    const events = collectWrites(storage);

    expect(await storage.snapshot.readAll()).toEqual(EMPTY_CONTENTS);
    await storage.snapshot.replaceAll({
      exercises: [builtInExercise],
      workoutTemplates: [deletedTemplate],
      workoutSessions: [completedSession],
    });

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [builtInExercise],
      workoutTemplates: [deletedTemplate],
      workoutSessions: [completedSession],
    });
    expect(
      await storage.account.read((reader) => reader.get(V2_ACCOUNT_FIXTURE.id)),
    ).toEqual(V2_ACCOUNT_FIXTURE);
    expect(events).toEqual([ALL_STORES_EVENT]);
  });

  it('notifies snapshot replacements with local default and remote origins', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await storage.snapshot.replaceAll({ ...V1_GYM_FIXTURE });
    await storage.snapshot.replaceAll(
      {
        exercises: [builtInExercise],
        workoutTemplates: [deletedTemplate],
        workoutSessions: [],
      },
      { origin: 'remote' },
    );

    expect(events).toEqual([
      ALL_STORES_EVENT,
      { stores: [...GYM_STORE_NAMES], origin: 'remote' },
    ]);
  });

  it('preserves the prior snapshot and emits no event when replacement fails', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    await storage.snapshot.replaceAll({
      exercises: [customExercise],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([ALL_STORES_EVENT]);

    const duplicateName = {
      ...builtInExercise,
      id: 'duplicate-bench-press',
      name: 'barbell bench press',
      nameKey: normalizeExerciseName('barbell bench press'),
    };

    await expect(
      storage.snapshot.replaceAll({
        exercises: [builtInExercise, duplicateName],
        workoutTemplates: [liveTemplate],
        workoutSessions: [activeSession],
      }),
    ).rejects.toThrow();

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [customExercise],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([ALL_STORES_EVENT]);
  });

  it('emits both origins for overlapping remote replace and local write', async () => {
    const { database, storage } = trackStorageWithDatabase();
    const events = collectWrites(storage);
    const entered = deferred();
    const release = deferred();
    const originalReplaceStores = database.replaceStores.bind(database);
    vi.spyOn(database, 'replaceStores').mockImplementation(
      async (stores, contents, options) => {
        entered.resolve();
        await release.promise;
        return originalReplaceStores(stores, contents, options);
      },
    );

    const replace = storage.snapshot.replaceAll(
      {
        exercises: [customExercise],
        workoutTemplates: [deletedTemplate],
        workoutSessions: [],
      },
      { origin: 'remote' },
    );
    await entered.promise;
    await storage.gym.exercises.write((writer) => writer.put(customExercise));
    expect(events).toEqual([{ stores: ['exercises'], origin: 'local' }]);

    release.resolve();
    await replace;

    expect(events).toEqual([
      { stores: ['exercises'], origin: 'local' },
      { stores: [...GYM_STORE_NAMES], origin: 'remote' },
    ]);
  });

  it('isolates listener failures and supports unsubscribe', async () => {
    const storage = trackStorage();
    const throwing = vi.fn(() => {
      throw new Error('listener failure');
    });
    const sibling = vi.fn();
    const unsubscribeThrowing = storage.onWrite(throwing);
    const unsubscribeSibling = storage.onWrite(sibling);

    await expect(
      storage.gym.exercises.write((writer) => writer.put(customExercise)),
    ).resolves.toBeUndefined();

    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
    expect(await storage.gym.exercises.read((reader) => reader.list())).toEqual(
      [customExercise],
    );

    unsubscribeThrowing();
    unsubscribeSibling();
    await storage.gym.exercises.write((writer) => writer.put(builtInExercise));
    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
  });

  it('creates storage through createIndexedDbStorage with default options', async () => {
    cleanups.push(() => destroyDatabase(DATABASE_NAME));
    const storage = createIndexedDbStorage();

    await storage.gym.exercises.write((writer) => writer.put(customExercise));

    expect(
      await storage.gym.exercises.read((reader) =>
        reader.get(customExercise.id),
      ),
    ).toEqual(customExercise);
    await storage.snapshot.replaceAll(EMPTY_CONTENTS);
    expect(await storage.snapshot.readAll()).toEqual(EMPTY_CONTENTS);
  });
});
