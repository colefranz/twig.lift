'use client';

import { useStorageState } from '../lib/storage/storage-context';

export interface StorageFailureState {
  readonly isError: boolean;
  readonly message: string | null;
  readonly retry: () => void;
}

const noop = () => undefined;

export function useStorageFailure(): StorageFailureState {
  const storage = useStorageState();
  const isError = storage.status === 'error';

  return {
    isError,
    message: isError ? storage.message : null,
    retry: storage.status === 'error' ? storage.retry : noop,
  };
}
