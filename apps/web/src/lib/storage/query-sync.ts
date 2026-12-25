import type { QueryClient } from '@tanstack/react-query';
import type { SnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { gymKeys } from './query-keys';

type QueryKey = readonly unknown[];

const QUERY_KEYS_BY_STORE: Record<string, readonly QueryKey[]> = {
  exercises: [gymKeys.exercises, gymKeys.lastPerformance],
  workoutTemplates: [gymKeys.templates],
  workoutSessions: [
    gymKeys.activeSession,
    gymKeys.completedSessions,
    gymKeys.lastPerformance,
  ],
};

function sameKey(left: QueryKey, right: QueryKey): boolean {
  return (
    left.length === right.length &&
    left.every((part, index) => part === right[index])
  );
}

export function queryKeysForStores(
  stores: readonly string[],
): readonly QueryKey[] {
  const keys: QueryKey[] = [];
  for (const store of stores) {
    for (const key of QUERY_KEYS_BY_STORE[store] ?? []) {
      if (!keys.some((existing) => sameKey(existing, key))) {
        keys.push(key);
      }
    }
  }
  return keys;
}

export function invalidatesGymOnWrite(
  storage: Storage,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return storage.onWrite((event) => {
    if (event.origin !== 'local') {
      return;
    }
    for (const queryKey of queryKeysForStores(event.stores)) {
      void queryClient.invalidateQueries({ queryKey });
    }
  });
}

export function invalidatesGymOnSnapshotApplied(
  snapshot: Pick<SnapshotService, 'subscribe'>,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return snapshot.subscribe(() => {
    void queryClient.invalidateQueries({ queryKey: gymKeys.all });
  });
}
