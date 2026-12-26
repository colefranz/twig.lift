import {
  accountRecordSchema,
  exerciseRecordSchema,
  workoutSessionSchema,
  workoutTemplateSchema,
} from '@branz/contracts';
import {
  createDatabase,
  defineDatabase,
  type IndexedDbDatabase,
  type SchemasOf,
  type StoresOf,
} from '@branz/local-first/storage';

export const DATABASE_NAME = 'twig-lift-db';
export const DATABASE_VERSION = 1;

export const ACCOUNTS_STORE = 'accounts';
export const EXERCISES_STORE = 'exercises';
export const WORKOUT_TEMPLATES_STORE = 'workoutTemplates';
export const WORKOUT_SESSIONS_STORE = 'workoutSessions';

export const ACCOUNTS_BY_NAME_KEY_INDEX = 'byNameKey';
export const EXERCISES_BY_NAME_KEY_INDEX = 'byNameKey';
export const WORKOUT_SESSIONS_BY_STATUS_INDEX = 'byStatus';
export const WORKOUT_SESSIONS_BY_STARTED_INDEX = 'byStarted';

export const GYM_STORES = [
  EXERCISES_STORE,
  WORKOUT_TEMPLATES_STORE,
  WORKOUT_SESSIONS_STORE,
] as const;

export type GymStoreName = (typeof GYM_STORES)[number];

export interface AppDatabaseOptions {
  readonly databaseName?: string;
  readonly now?: () => Date;
  readonly createId?: () => string;
}

const appDatabaseStores = {
  accounts: {
    keyPath: 'id',
    indexes: [
      {
        name: ACCOUNTS_BY_NAME_KEY_INDEX,
        keyPath: 'nameKey',
        unique: true,
      },
    ],
    parse: (value: unknown) => accountRecordSchema.parse(value),
    validate: (value: unknown) => accountRecordSchema.parse(value),
  },
  exercises: {
    keyPath: 'id',
    indexes: [
      {
        name: EXERCISES_BY_NAME_KEY_INDEX,
        keyPath: 'nameKey',
        unique: true,
      },
    ],
    parse: (value: unknown) => exerciseRecordSchema.parse(value),
    validate: (value: unknown) => exerciseRecordSchema.parse(value),
  },
  workoutTemplates: {
    keyPath: 'id',
    parse: (value: unknown) => workoutTemplateSchema.parse(value),
    validate: (value: unknown) => workoutTemplateSchema.parse(value),
  },
  workoutSessions: {
    keyPath: 'id',
    indexes: [
      {
        name: WORKOUT_SESSIONS_BY_STATUS_INDEX,
        keyPath: 'status',
        unique: false,
      },
      {
        name: WORKOUT_SESSIONS_BY_STARTED_INDEX,
        keyPath: 'startedAt',
        unique: false,
      },
    ],
    parse: (value: unknown) => workoutSessionSchema.parse(value),
    validate: (value: unknown) => workoutSessionSchema.parse(value),
  },
} as const;

export function defineAppDatabase(databaseName = DATABASE_NAME) {
  return defineDatabase<typeof appDatabaseStores>({
    name: databaseName,
    version: DATABASE_VERSION,
    stores: appDatabaseStores,
  });
}

export type AppDatabaseDefinition = ReturnType<typeof defineAppDatabase>;
export type AppSchemas = SchemasOf<AppDatabaseDefinition>;
export type AppStores = StoresOf<AppSchemas>;
export type AppDatabase = IndexedDbDatabase<AppSchemas>;

export function createAppDatabase(
  options: AppDatabaseOptions = {},
): AppDatabase {
  return createDatabase(defineAppDatabase(options.databaseName), {
    now: options.now,
    createId: options.createId,
  });
}
