import type { QueryClient } from '@tanstack/react-query';
import type { SnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { gymKeys } from './query-keys';

export function invalidatesGymOnWrite(
  storage: Storage,
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
): () => void {
  return storage.onWrite((event) => {
    if (event.origin !== 'local') {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: gymKeys.all });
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
