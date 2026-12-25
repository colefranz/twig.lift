import 'fake-indexeddb/auto';
import {
  accountRecordSchema,
  exerciseRecordSchema,
  normalizeAccountName,
  normalizeExerciseName,
  workoutSessionSchema,
  workoutTemplateSchema,
} from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ACCOUNTS_BY_NAME_KEY_INDEX,
  ACCOUNTS_STORE,
  DATABASE_NAME,
  DATABASE_VERSION,
  EXERCISES_BY_NAME_KEY_INDEX,
  EXERCISES_STORE,
  GYM_STORES,
  WORKOUT_SESSIONS_BY_STARTED_INDEX,
  WORKOUT_SESSIONS_BY_STATUS_INDEX,
  WORKOUT_SESSIONS_STORE,
  WORKOUT_TEMPLATES_STORE,
  createAppDatabase,
  type AppDatabaseOptions,
} from './database';
import { V1_GYM_FIXTURE, V1_SCHEMA_FIXTURE } from './v1-fixture';
import { V2_ACCOUNT_FIXTURE, V2_SCHEMA_FIXTURE } from './v2-fixture';

const databaseNames = new Set<string>();
const openDatabases: Array<ReturnType<typeof createAppDatabase>> = [];

function databaseName(): string {
  return `twig-lift-test-${crypto.randomUUID()}`;
}

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function createTestDatabase(options: AppDatabaseOptions = {}) {
  const name = options.databaseName ?? databaseName();
  const database = createAppDatabase({ ...options, databaseName: name });
  databaseNames.add(name);
  openDatabases.push(database);
  return database;
}

afterEach(async () => {
  for (const database of openDatabases.splice(0)) {
    database.close();
  }
  for (const name of databaseNames) {
    await destroyDatabase(name);
  }
  databaseNames.clear();
});

function openDatabaseSchema(name: string): Promise<{
  version: number;
  stores: {
    name: string;
    keyPath: string | string[] | null;
    indexes: { name: string; keyPath: string | string[]; unique: boolean }[];
  }[];
}> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const stores = [...database.objectStoreNames].sort().map((storeName) => {
        const transaction = database.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const indexes = [...store.indexNames].sort().map((indexName) => {
          const index = store.index(indexName);
          return {
            name: indexName,
            keyPath: index.keyPath,
            unique: index.unique,
          };
        });
        return {
          name: storeName,
          keyPath: store.keyPath,
          indexes,
        };
      });
      const version = database.version;
      database.close();
      resolve({ version, stores });
    };
  });
}

async function seedV1Database(name: string): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, V1_SCHEMA_FIXTURE.version);
    request.onupgradeneeded = () => {
      const upgraded = request.result;
      for (const storeFixture of V1_SCHEMA_FIXTURE.stores) {
        const store = upgraded.createObjectStore(storeFixture.name, {
          keyPath: storeFixture.keyPath,
        });
        for (const index of storeFixture.indexes) {
          store.createIndex(index.name, index.keyPath, {
            unique: index.unique,
          });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(
      ['exercises', 'workoutTemplates', 'workoutSessions'],
      'readwrite',
    );
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    for (const exercise of V1_GYM_FIXTURE.exercises) {
      transaction.objectStore('exercises').put(exercise);
    }
    for (const template of V1_GYM_FIXTURE.workoutTemplates) {
      transaction.objectStore('workoutTemplates').put(template);
    }
    for (const session of V1_GYM_FIXTURE.workoutSessions) {
      transaction.objectStore('workoutSessions').put(session);
    }
  });
  database.close();
}

describe('app database physical contract', () => {
  it('pins the v2 schema stores and indexes', async () => {
    expect(DATABASE_NAME).toBe(V2_SCHEMA_FIXTURE.databaseName);
    expect(DATABASE_VERSION).toBe(V2_SCHEMA_FIXTURE.version);
    expect(GYM_STORES).toEqual([
      'exercises',
      'workoutTemplates',
      'workoutSessions',
    ]);
    expect([
      ACCOUNTS_STORE,
      EXERCISES_STORE,
      WORKOUT_TEMPLATES_STORE,
      WORKOUT_SESSIONS_STORE,
    ]).toEqual([
      'accounts',
      'exercises',
      'workoutTemplates',
      'workoutSessions',
    ]);
    expect([
      ACCOUNTS_BY_NAME_KEY_INDEX,
      EXERCISES_BY_NAME_KEY_INDEX,
      WORKOUT_SESSIONS_BY_STATUS_INDEX,
      WORKOUT_SESSIONS_BY_STARTED_INDEX,
    ]).toEqual(['byNameKey', 'byNameKey', 'byStatus', 'byStarted']);

    const name = databaseName();
    const database = createTestDatabase({ databaseName: name });
    await database.read(['exercises'], (stores) => stores.exercises.count());

    const schema = await openDatabaseSchema(name);
    expect(schema).toEqual({
      version: V2_SCHEMA_FIXTURE.version,
      stores: V2_SCHEMA_FIXTURE.stores,
    });
  });

  it('upgrades a v1 database to v2 while preserving gym records', async () => {
    const name = databaseName();
    await seedV1Database(name);
    databaseNames.add(name);

    const database = createTestDatabase({ databaseName: name });
    const restored = await database.read(GYM_STORES, async (stores) => ({
      exercises: await stores.exercises.getAll(),
      workoutTemplates: await stores.workoutTemplates.getAll(),
      workoutSessions: await stores.workoutSessions.getAll(),
    }));

    expect(restored).toEqual(V1_GYM_FIXTURE);
    expect(await openDatabaseSchema(name)).toEqual({
      version: V2_SCHEMA_FIXTURE.version,
      stores: V2_SCHEMA_FIXTURE.stores,
    });

    await database.write(['accounts'], (stores) =>
      stores.accounts.put(V2_ACCOUNT_FIXTURE),
    );
    const stored = await database.read(['accounts'], (stores) =>
      stores.accounts.getByIndex(
        'byNameKey',
        normalizeAccountName(V2_ACCOUNT_FIXTURE.name),
      ),
    );
    expect(stored).toEqual(V2_ACCOUNT_FIXTURE);
  });

  it('round-trips fixture records and indexes across gym stores', async () => {
    expect(accountRecordSchema.parse(V2_ACCOUNT_FIXTURE)).toEqual(
      V2_ACCOUNT_FIXTURE,
    );
    for (const exercise of V1_GYM_FIXTURE.exercises) {
      expect(exerciseRecordSchema.parse(exercise)).toEqual(exercise);
    }
    for (const template of V1_GYM_FIXTURE.workoutTemplates) {
      expect(workoutTemplateSchema.parse(template)).toEqual(template);
    }
    for (const session of V1_GYM_FIXTURE.workoutSessions) {
      expect(workoutSessionSchema.parse(session)).toEqual(session);
    }

    const name = databaseName();
    const database = createTestDatabase({ databaseName: name });
    await database.write(GYM_STORES, async (stores) => {
      for (const exercise of V1_GYM_FIXTURE.exercises) {
        await stores.exercises.put(exercise);
      }
      for (const template of V1_GYM_FIXTURE.workoutTemplates) {
        await stores.workoutTemplates.put(template);
      }
      for (const session of V1_GYM_FIXTURE.workoutSessions) {
        await stores.workoutSessions.put(session);
      }
    });

    const reader = createTestDatabase({ databaseName: name });
    const firstExercise = V1_GYM_FIXTURE.exercises[0];
    const result = await reader.read(GYM_STORES, async (stores) => ({
      exercises: await stores.exercises.getAll(),
      exerciseById: await stores.exercises.get(firstExercise.id),
      exerciseByNameKey: await stores.exercises.getByIndex(
        EXERCISES_BY_NAME_KEY_INDEX,
        firstExercise.nameKey,
      ),
      templates: await stores.workoutTemplates.getAll(),
      sessions: await stores.workoutSessions.getAll(),
      activeSessions: await stores.workoutSessions.getAllByIndex(
        WORKOUT_SESSIONS_BY_STATUS_INDEX,
        'active',
      ),
      sessionsByStarted: await stores.workoutSessions.getAllByIndex(
        WORKOUT_SESSIONS_BY_STARTED_INDEX,
      ),
    }));

    expect(result.exercises).toEqual(V1_GYM_FIXTURE.exercises);
    expect(result.exerciseById).toEqual(firstExercise);
    expect(result.exerciseByNameKey).toEqual(firstExercise);
    expect(result.templates).toEqual(V1_GYM_FIXTURE.workoutTemplates);
    expect(result.sessions).toEqual(V1_GYM_FIXTURE.workoutSessions);
    expect(result.activeSessions).toEqual([V1_GYM_FIXTURE.workoutSessions[0]]);
    expect(result.sessionsByStarted).toEqual([
      V1_GYM_FIXTURE.workoutSessions[1],
      V1_GYM_FIXTURE.workoutSessions[0],
    ]);
    expect(
      result.templates.some((template) => template.deletedAt !== null),
    ).toBe(true);
  });

  it('enforces the unique byNameKey index', async () => {
    const database = createTestDatabase({ databaseName: databaseName() });
    const original = V1_GYM_FIXTURE.exercises[0];
    await database.write(GYM_STORES, (stores) =>
      stores.exercises.put(original),
    );

    const duplicate = {
      ...original,
      id: 'second-fixture-curl',
      name: 'Fixture Curl',
      nameKey: normalizeExerciseName('Fixture Curl'),
    };

    await expect(
      database.write(GYM_STORES, (stores) => stores.exercises.put(duplicate)),
    ).rejects.toThrow();
    expect(
      await database.read(GYM_STORES, (stores) => stores.exercises.getAll()),
    ).toEqual([original]);
  });

  it('enforces the unique accounts byNameKey index', async () => {
    const database = createTestDatabase({ databaseName: databaseName() });
    await database.write(['accounts'], (stores) =>
      stores.accounts.put(V2_ACCOUNT_FIXTURE),
    );

    const duplicate = {
      ...V2_ACCOUNT_FIXTURE,
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    };

    await expect(
      database.write(['accounts'], (stores) => stores.accounts.put(duplicate)),
    ).rejects.toThrow();
    expect(
      await database.read(['accounts'], (stores) => stores.accounts.getAll()),
    ).toEqual([V2_ACCOUNT_FIXTURE]);
  });

  it('rejects malformed records through the write codec', async () => {
    const database = createTestDatabase({ databaseName: databaseName() });
    const malformed = {
      ...V1_GYM_FIXTURE.exercises[0],
      createdAt: 'yesterday',
    };

    await expect(
      database.write(GYM_STORES, (stores) => stores.exercises.put(malformed)),
    ).rejects.toThrow();
    expect(
      await database.read(GYM_STORES, (stores) => stores.exercises.getAll()),
    ).toEqual([]);
  });

  it('exposes injected clock, monotonic timestamps, and injected ids', () => {
    const fixed = new Date('2026-12-01T10:00:00.000Z');
    const database = createTestDatabase({
      databaseName: databaseName(),
      now: () => fixed,
      createId: () => 'fixed-id',
    });

    expect(database.clock.now()).toEqual(fixed);
    expect(database.clock.nextTimestamp()).toBe('2026-12-01T10:00:00.000Z');
    expect(database.clock.nextTimestamp()).toBe('2026-12-01T10:00:00.001Z');
    expect(database.clock.createId()).toBe('fixed-id');
  });

  it('generates uuid ids by default', () => {
    const database = createTestDatabase({ databaseName: databaseName() });

    expect(database.clock.createId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
