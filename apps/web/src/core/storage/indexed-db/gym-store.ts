import type { StoreHandles } from '@branz/local-first/storage';
import type {
  ExercisesReader,
  ExercisesWriter,
  GymReader,
  GymStore,
  GymWriter,
  WorkoutSessionsReader,
  WorkoutSessionsWriter,
  WorkoutTemplatesReader,
  WorkoutTemplatesWriter,
} from '../ports';
import {
  EXERCISES_BY_NAME_KEY_INDEX,
  EXERCISES_STORE,
  GYM_STORES,
  WORKOUT_SESSIONS_BY_STARTED_INDEX,
  WORKOUT_SESSIONS_BY_STATUS_INDEX,
  WORKOUT_SESSIONS_STORE,
  WORKOUT_TEMPLATES_STORE,
  type AppDatabase,
  type AppSchemas,
  type GymStoreName,
} from './database';

type GymHandles = StoreHandles<AppSchemas, GymStoreName>;

function createExercisesReader(
  handle: GymHandles['exercises'],
): ExercisesReader {
  return {
    get: (id) => handle.get(id),
    getByNameKey: (nameKey) =>
      handle.getByIndex(EXERCISES_BY_NAME_KEY_INDEX, nameKey),
    list: () => handle.getAll(),
  };
}

function createExercisesWriter(
  handle: GymHandles['exercises'],
): ExercisesWriter {
  return {
    ...createExercisesReader(handle),
    async put(exercise) {
      await handle.put(exercise);
    },
  };
}

function createWorkoutTemplatesReader(
  handle: GymHandles['workoutTemplates'],
): WorkoutTemplatesReader {
  return {
    get: (id) => handle.get(id),
    list: () => handle.getAll(),
  };
}

function createWorkoutTemplatesWriter(
  handle: GymHandles['workoutTemplates'],
): WorkoutTemplatesWriter {
  return {
    ...createWorkoutTemplatesReader(handle),
    async put(template) {
      await handle.put(template);
    },
  };
}

function createWorkoutSessionsReader(
  handle: GymHandles['workoutSessions'],
): WorkoutSessionsReader {
  return {
    get: (id) => handle.get(id),
    list: () => handle.getAll(),
    listByStatus: (status) =>
      handle.getAllByIndex(WORKOUT_SESSIONS_BY_STATUS_INDEX, status),
    listByStarted: () =>
      handle.getAllByIndex(WORKOUT_SESSIONS_BY_STARTED_INDEX),
  };
}

function createWorkoutSessionsWriter(
  handle: GymHandles['workoutSessions'],
): WorkoutSessionsWriter {
  return {
    ...createWorkoutSessionsReader(handle),
    async put(session) {
      await handle.put(session);
    },
    async delete(id) {
      await handle.delete(id);
    },
  };
}

function createGymReader(stores: GymHandles): GymReader {
  return {
    exercises: createExercisesReader(stores.exercises),
    workoutTemplates: createWorkoutTemplatesReader(stores.workoutTemplates),
    workoutSessions: createWorkoutSessionsReader(stores.workoutSessions),
  };
}

function createGymWriter(stores: GymHandles): GymWriter {
  return {
    exercises: createExercisesWriter(stores.exercises),
    workoutTemplates: createWorkoutTemplatesWriter(stores.workoutTemplates),
    workoutSessions: createWorkoutSessionsWriter(stores.workoutSessions),
  };
}

export function createGymStore(database: AppDatabase): GymStore {
  return {
    read(work) {
      return database.read(GYM_STORES, (stores) =>
        work(createGymReader(stores)),
      );
    },
    write(work) {
      return database.write(GYM_STORES, (stores) =>
        work(createGymWriter(stores)),
      );
    },
    exercises: {
      read: (work) =>
        database.read([EXERCISES_STORE], (stores) =>
          work(createExercisesReader(stores.exercises)),
        ),
      write: (work) =>
        database.write([EXERCISES_STORE], (stores) =>
          work(createExercisesWriter(stores.exercises)),
        ),
    },
    workoutTemplates: {
      read: (work) =>
        database.read([WORKOUT_TEMPLATES_STORE], (stores) =>
          work(createWorkoutTemplatesReader(stores.workoutTemplates)),
        ),
      write: (work) =>
        database.write([WORKOUT_TEMPLATES_STORE], (stores) =>
          work(createWorkoutTemplatesWriter(stores.workoutTemplates)),
        ),
    },
    workoutSessions: {
      read: (work) =>
        database.read([WORKOUT_SESSIONS_STORE], (stores) =>
          work(createWorkoutSessionsReader(stores.workoutSessions)),
        ),
      write: (work) =>
        database.write([WORKOUT_SESSIONS_STORE], (stores) =>
          work(createWorkoutSessionsWriter(stores.workoutSessions)),
        ),
    },
  };
}
