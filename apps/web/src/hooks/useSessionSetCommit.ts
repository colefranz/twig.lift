'use client';

import { commandErrorMessage } from '../lib/command-error-message';
import type { SessionCommandQueue } from './useSessionCommandQueue';

export type SessionSetField = 'weight' | 'reps' | 'duration';

export interface UseSessionSetCommitOptions {
  readonly ending: boolean;
  readonly queue: SessionCommandQueue;
  readonly onError: (message: string | null) => void;
}

export type CommitSetField = (
  field: SessionSetField,
  setId: string,
  value: number | null,
) => Promise<void> | void;

export function useSessionSetCommit({
  ending,
  queue,
  onError,
}: UseSessionSetCommitOptions): CommitSetField {
  return (field, setId, value) => {
    if (ending) {
      return Promise.reject(new Error('This workout is ending.'));
    }
    const command =
      field === 'weight'
        ? queue.setWeight(setId, value)
        : field === 'reps'
          ? queue.setReps(setId, value)
          : queue.setDuration(setId, value);
    onError(null);
    return command.then(
      () => {},
      (error: unknown) => {
        onError(commandErrorMessage(error, 'Could not update this set.'));
        throw error;
      },
    );
  };
}
