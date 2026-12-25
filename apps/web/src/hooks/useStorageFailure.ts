'use client';

import { useActiveAccountState } from '../lib/auth';
import { useStorageState } from '../lib/storage/storage-context';

export interface StorageFailureState {
  readonly isError: boolean;
  readonly message: string | null;
  readonly retry: () => void;
}

const ACCOUNT_ERROR_MESSAGE =
  'Your account could not be loaded from local storage.';

export function useStorageFailure(): StorageFailureState {
  const activeAccount = useActiveAccountState();
  const storage = useStorageState();
  const isError =
    activeAccount.status === 'error' || storage.status === 'error';
  const message = isError
    ? storage.status === 'error'
      ? storage.message
      : ACCOUNT_ERROR_MESSAGE
    : null;
  const retry =
    storage.status === 'error'
      ? storage.retry
      : () => {
          window.location.reload();
        };

  return { isError, message, retry };
}
