'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { browserActiveAccount } from '../active-account';
import {
  invalidatesGymOnSnapshotApplied,
  invalidatesGymOnWrite,
} from './query-sync';
import {
  StorageUnavailableError,
  getBrowserStorage,
  prepareRuntime,
  type StorageRuntime,
} from './runtime';

export type StorageState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly runtime: StorageRuntime }
  | {
      readonly status: 'error';
      readonly message: string;
      readonly retry: () => void;
    };

const StorageContext = createContext<StorageState | null>(null);

function storageErrorMessage(error: unknown): string {
  if (error instanceof StorageUnavailableError) {
    return error.message;
  }
  return 'Local storage could not be opened in this browser.';
}

export function StorageProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<StorageState>({ status: 'loading' });

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribeWrites: (() => void) | undefined;
    let unsubscribeApplied: (() => void) | undefined;

    void (async () => {
      try {
        const runtime = getBrowserStorage();
        await prepareRuntime(runtime, async (accounts) => {
          if (cancelled) {
            return;
          }
          await browserActiveAccount.start(accounts);
        });
        if (cancelled) {
          return;
        }
        unsubscribeWrites = invalidatesGymOnWrite(runtime.storage, queryClient);
        unsubscribeApplied = invalidatesGymOnSnapshotApplied(
          runtime.snapshot,
          queryClient,
        );
        setState({ status: 'ready', runtime });
      } catch (error) {
        if (cancelled) {
          return;
        }
        browserActiveAccount.fail();
        setState({
          status: 'error',
          message: storageErrorMessage(error),
          retry,
        });
      }
    })();

    return () => {
      cancelled = true;
      unsubscribeWrites?.();
      unsubscribeApplied?.();
      browserActiveAccount.dispose();
    };
  }, [attempt, queryClient, retry]);

  return (
    <StorageContext.Provider value={state}>{children}</StorageContext.Provider>
  );
}

export function useStorageState(): StorageState {
  const state = useContext(StorageContext);
  if (!state) {
    throw new Error('useStorageState must be used within StorageProvider');
  }
  return state;
}
