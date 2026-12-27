'use client';

import type { WorkoutSession } from '@branz/contracts';
import type { SessionSetValues } from '../core/gym';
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

export type CommitSetValues = (
  setId: string,
  values: SessionSetValues,
) => Promise<void> | void;

export interface SessionSetCommit {
  readonly commitSetField: CommitSetField;
  readonly commitSetValues: CommitSetValues;
}

export function useSessionSetCommit({
  ending,
  queue,
  onError,
}: UseSessionSetCommitOptions): SessionSetCommit {
  const run = (createCommand: () => Promise<WorkoutSession>): Promise<void> => {
    if (ending) {
      return Promise.reject(new Error('This workout is ending.'));
    }
    onError(null);
    let command: Promise<WorkoutSession>;
    try {
      command = createCommand();
    } catch (error: unknown) {
      onError(commandErrorMessage(error, 'Could not update this set.'));
      return Promise.reject(error);
    }
    return command.then(
      () => {},
      (error: unknown) => {
        onError(commandErrorMessage(error, 'Could not update this set.'));
        throw error;
      },
    );
  };

  const commitSetField: CommitSetField = (field, setId, value) =>
    run(() =>
      field === 'weight'
        ? queue.setWeight(setId, value)
        : field === 'reps'
          ? queue.setReps(setId, value)
          : queue.setDuration(setId, value),
    );

  const commitSetValues: CommitSetValues = (setId, values) =>
    run(() => queue.setValues(setId, values));

  return { commitSetField, commitSetValues };
}
