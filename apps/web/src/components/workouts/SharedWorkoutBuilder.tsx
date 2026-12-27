'use client';

import type { ExerciseRecord, SharedWorkout } from '@branz/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearPendingShareCode,
  decodeSharedWorkout,
  draftFromSharedWorkout,
  mergeExerciseCatalog,
  readPendingShareCode,
  sharedWorkoutErrorMessage,
} from '../../core/share';
import { useFindOrCreateExercises } from '../../hooks/useGymCommands';
import { useExercises } from '../../hooks/useGymQueries';
import { commandErrorMessage } from '../../lib/command-error-message';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { exercisesQueryFallback } from './exercises-query-fallback';
import { WorkoutBuilderForm } from './WorkoutBuilderForm';

const SHARED_WORKOUT_RESOLVE_ERROR_MESSAGE =
  'Could not prepare the shared workout. Try again.';

const NO_EXERCISES: readonly ExerciseRecord[] = [];

type SharedWorkoutOutcome =
  | {
      readonly attempt: number;
      readonly code: string;
      readonly status: 'error';
      readonly message: string;
    }
  | {
      readonly attempt: number;
      readonly code: string;
      readonly status: 'ready';
      readonly workout: SharedWorkout;
      readonly resolved: readonly ExerciseRecord[];
    };

export interface SharedWorkoutBuilderProps {
  readonly code: string;
  readonly renderPage: RenderPage;
}

export function SharedWorkoutBuilder({
  code,
  renderPage,
}: SharedWorkoutBuilderProps) {
  const findOrCreateExercises = useFindOrCreateExercises();
  const exercisesQuery = useExercises();
  const resolveExercises = useRef(findOrCreateExercises.mutateAsync);
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<SharedWorkoutOutcome | null>(null);

  useEffect(() => {
    resolveExercises.current = findOrCreateExercises.mutateAsync;
  }, [findOrCreateExercises.mutateAsync]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let workout: SharedWorkout;
      try {
        workout = await decodeSharedWorkout(code);
      } catch (error) {
        if (!cancelled) {
          if (readPendingShareCode() === code) {
            clearPendingShareCode();
          }
          setOutcome({
            attempt,
            code,
            status: 'error',
            message: sharedWorkoutErrorMessage(error),
          });
        }
        return;
      }

      if (cancelled) {
        return;
      }

      let resolved: ExerciseRecord[];
      try {
        resolved = await resolveExercises.current(workout.exercises);
      } catch (error) {
        if (!cancelled) {
          setOutcome({
            attempt,
            code,
            status: 'error',
            message: commandErrorMessage(
              error,
              SHARED_WORKOUT_RESOLVE_ERROR_MESSAGE,
            ),
          });
        }
        return;
      }

      if (cancelled) {
        return;
      }

      clearPendingShareCode();
      setOutcome({
        attempt,
        code,
        status: 'ready',
        workout,
        resolved,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [code, attempt]);

  const current =
    outcome && outcome.attempt === attempt && outcome.code === code
      ? outcome
      : null;
  const catalog = exercisesQuery.data;
  const resolved =
    current?.status === 'ready' ? current.resolved : NO_EXERCISES;
  const exercises = useMemo(
    () => mergeExerciseCatalog(catalog ?? [], resolved),
    [catalog, resolved],
  );

  if (current === null) {
    return renderPage({
      content: <LoadingState label="Loading shared workout" />,
    });
  }

  if (current.status === 'error') {
    return renderPage({
      content: (
        <ErrorPanel
          message={current.message}
          onRetry={() => {
            setAttempt((previous) => previous + 1);
          }}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  const catalogFallback = exercisesQueryFallback(
    exercisesQuery,
    'Loading shared workout',
  );
  if (catalogFallback) {
    return renderPage({ content: catalogFallback });
  }

  return (
    <WorkoutBuilderForm
      key={code}
      template={null}
      initialDraft={draftFromSharedWorkout(current.workout, current.resolved)}
      exercises={exercises}
      renderPage={renderPage}
    />
  );
}
