import type { SnapshotContents, SnapshotStore } from '../ports';
import { GYM_STORES, type AppDatabase } from './database';

export function createSnapshotStore(database: AppDatabase): SnapshotStore {
  return {
    async readAll(): Promise<SnapshotContents> {
      const contents = await database.readStores(GYM_STORES);
      return {
        exercises: [...contents.exercises],
        workoutTemplates: [...contents.workoutTemplates],
        workoutSessions: [...contents.workoutSessions],
      };
    },
    async replaceAll(contents, options) {
      await database.replaceStores(
        GYM_STORES,
        {
          exercises: contents.exercises,
          workoutTemplates: contents.workoutTemplates,
          workoutSessions: contents.workoutSessions,
        },
        { origin: options?.origin ?? 'local' },
      );
    },
  };
}
