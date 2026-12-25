import 'fake-indexeddb/auto';
import {
  exerciseRecordSchema,
  normalizeExerciseName,
  workoutSessionSchema,
  workoutTemplateSchema,
} from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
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

describe('app database physical contract', () => {
  it('pins the v1 gym schema stores and indexes', async () => {
    expect(DATABASE_NAME).toBe(V1_SCHEMA_FIXTURE.databaseName);
    expect(DATABASE_VERSION).toBe(V1_SCHEMA_FIXTURE.version);
    expect(GYM_STORES).toEqual([
      'exercises',
      'workoutTemplates',
      'workoutSessions',
    ]);
    expect([
      EXERCISES_STORE,
      WORKOUT_TEMPLATES_STORE,
      WORKOUT_SESSIONS_STORE,
    ]).toEqual(['exercises', 'workoutTemplates', 'workoutSessions']);
    expect([
      EXERCISES_BY_NAME_KEY_INDEX,
      WORKOUT_SESSIONS_BY_STATUS_INDEX,
      WORKOUT_SESSIONS_BY_STARTED_INDEX,
    ]).toEqual(['byNameKey', 'byStatus', 'byStarted']);

    const name = databaseName();
    const database = createTestDatabase({ databaseName: name });
    await database.read(['exercises'], (stores) => stores.exercises.count());

    const schema = await openDatabaseSchema(name);
    expect(schema).toEqual({
      version: V1_SCHEMA_FIXTURE.version,
      stores: V1_SCHEMA_FIXTURE.stores,
    });
  });

  it('round-trips fixture records and indexes across gym stores', async () => {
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
