'use client';

import type {
  ExerciseRecord,
  TrackingType,
  WorkoutSession,
} from '@branz/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEndSession } from '../../hooks/useEndSession';
import { useExerciseCatalog } from '../../hooks/useExerciseCatalog';
import { useFindOrCreateExercise } from '../../hooks/useGymCommands';
import { useSessionCommandQueue } from '../../hooks/useSessionCommandQueue';
import {
  useSessionSetCommit,
  type CommitSetField,
  type CommitSetValues,
} from '../../hooks/useSessionSetCommit';
import { useTrackingTypeChange } from '../../hooks/useTrackingTypeChange';
import { commandErrorMessage } from '../../lib/command-error-message';
import { useExpandedExerciseIds } from './useExpandedExerciseIds';

export interface RemoveExerciseTarget {
  readonly id: string;
  readonly name: string;
}

export interface UseActiveWorkoutSessionOptions {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
  readonly ending: boolean;
  readonly onEndingChange: (ending: boolean) => void;
}

export interface ActiveWorkoutSessionModel {
  readonly session: WorkoutSession;
  readonly ending: boolean;
  readonly structuralDisabled: boolean;
  readonly actionError: string | null;
  readonly mergedExercises: readonly ExerciseRecord[];
  readonly selectedExerciseIds: readonly string[];
  readonly expandedIds: ReadonlySet<string>;
  readonly trackingPendingIds: ReadonlySet<string>;
  readonly cancelOpen: boolean;
  readonly removeExerciseTarget: RemoveExerciseTarget | null;
  readonly commitSetField: CommitSetField;
  readonly commitSetValues: CommitSetValues;
  readonly changeTrackingType: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => void;
  readonly toggleExpanded: (id: string) => void;
  readonly addDrop: (parentSetId: string) => void;
  readonly removeSet: (setId: string) => void;
  readonly requestRemoveExercise: (
    sessionExerciseId: string,
    exerciseName: string,
  ) => void;
  readonly cancelRemoveExercise: () => void;
  readonly confirmRemoveExercise: () => void;
  readonly addExercise: (exercise: ExerciseRecord) => Promise<void>;
  readonly createExercise: (name: string) => Promise<ExerciseRecord>;
  readonly moveExercise: (sessionExerciseId: string, toIndex: number) => void;
  readonly finish: () => void;
  readonly requestCancel: () => void;
  readonly closeCancel: () => void;
  readonly confirmCancel: () => void;
}

export function useActiveWorkoutSession({
  session,
  exercises,
  ending,
  onEndingChange,
}: UseActiveWorkoutSessionOptions): ActiveWorkoutSessionModel {
  const queue = useSessionCommandQueue();
  const findOrCreateExercise = useFindOrCreateExercise();
  const { mergedExercises, rememberExercise } = useExerciseCatalog(exercises);
  const {
    expandedIds,
    toggle: toggleExpanded,
    expand: expandExercise,
  } = useExpandedExerciseIds(session.exercises.map((exercise) => exercise.id));
  const [actionError, setActionError] = useState<string | null>(null);
  const [removeExerciseTarget, setRemoveExerciseTarget] =
    useState<RemoveExerciseTarget | null>(null);
  const [structuralPending, setStructuralPending] = useState(false);
  const structuralPendingRef = useRef(false);
  const endingRef = useRef(ending);
  const sessionRef = useRef(session);
  useEffect(() => {
    endingRef.current = ending;
  }, [ending]);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const { cancelOpen, finish, requestCancel, closeCancel, confirmCancel } =
    useEndSession({
      ending,
      queue,
      onEndingChange,
      onError: setActionError,
    });

  const { commitSetField, commitSetValues } = useSessionSetCommit({
    ending,
    queue,
    onError: setActionError,
  });

  const { trackingPendingIds, changeTrackingType } = useTrackingTypeChange({
    blocked: ending,
    apply: (exerciseId, trackingType) =>
      queue.setTrackingType(exerciseId, trackingType),
    onStart: () => setActionError(null),
    onSuccess: rememberExercise,
    onError: (error: unknown) => {
      setActionError(
        commandErrorMessage(error, 'Could not update tracking type.'),
      );
    },
  });

  const selectedExerciseIds = useMemo(
    () => session.exercises.map((entry) => entry.exerciseId),
    [session.exercises],
  );

  const structuralDisabled = ending || structuralPending;

  const setStructural = (pending: boolean) => {
    structuralPendingRef.current = pending;
    setStructuralPending(pending);
  };

  const runStructural = (
    command: Promise<WorkoutSession>,
    fallbackMessage: string,
  ) => {
    setActionError(null);
    setStructural(true);
    void command
      .catch((error: unknown) => {
        setActionError(commandErrorMessage(error, fallbackMessage));
      })
      .finally(() => {
        setStructural(false);
      });
  };

  const runGuardedStructural = (
    action: () => Promise<WorkoutSession>,
    fallbackMessage: string,
  ) => {
    if (structuralDisabled) {
      return;
    }
    runStructural(action(), fallbackMessage);
  };

  const addDrop = (parentSetId: string) => {
    runGuardedStructural(
      () => queue.addDropSet(parentSetId),
      'Could not add a drop set.',
    );
  };

  const removeSet = (setId: string) => {
    runGuardedStructural(
      () => queue.removeSet(setId),
      'Could not remove this set.',
    );
  };

  const requestRemoveExercise = (
    sessionExerciseId: string,
    exerciseName: string,
  ) => {
    if (structuralDisabled) {
      return;
    }
    setActionError(null);
    setRemoveExerciseTarget({ id: sessionExerciseId, name: exerciseName });
  };

  const cancelRemoveExercise = () => {
    setRemoveExerciseTarget(null);
  };

  const confirmRemoveExercise = () => {
    if (!removeExerciseTarget) {
      return;
    }
    if (structuralDisabled) {
      setRemoveExerciseTarget(null);
      return;
    }
    const { id } = removeExerciseTarget;
    setRemoveExerciseTarget(null);
    runStructural(queue.removeExercise(id), 'Could not remove this exercise.');
  };

  const moveExercise = (sessionExerciseId: string, toIndex: number) => {
    if (
      sessionRef.current.exercises.findIndex(
        (entry) => entry.id === sessionExerciseId,
      ) === -1
    ) {
      return;
    }
    runGuardedStructural(
      () => queue.moveExercise(sessionExerciseId, toIndex),
      'Could not reorder this exercise.',
    );
  };

  const addExercise = async (exercise: ExerciseRecord) => {
    if (endingRef.current) {
      setActionError('This workout is ending.');
      return;
    }
    const existingEntry = sessionRef.current.exercises.find(
      (entry) => entry.exerciseId === exercise.id,
    );
    if (existingEntry) {
      expandExercise(existingEntry.id);
      return;
    }
    if (structuralPendingRef.current) {
      setActionError('Another change is still being saved. Try again.');
      return;
    }
    setActionError(null);
    setStructural(true);
    try {
      const nextSession = await queue.addExercise(exercise.id);
      rememberExercise(exercise);
      const added = nextSession.exercises.find(
        (entry) => entry.exerciseId === exercise.id,
      );
      if (added) {
        expandExercise(added.id);
      }
    } catch (error: unknown) {
      setActionError(
        commandErrorMessage(error, 'Could not add this exercise.'),
      );
    } finally {
      setStructural(false);
    }
  };

  const createExercise = async (name: string): Promise<ExerciseRecord> => {
    const record = await findOrCreateExercise.mutateAsync(name);
    rememberExercise(record);
    return record;
  };

  return {
    session,
    ending,
    structuralDisabled,
    actionError,
    mergedExercises,
    selectedExerciseIds,
    expandedIds,
    trackingPendingIds,
    cancelOpen,
    removeExerciseTarget,
    commitSetField,
    commitSetValues,
    changeTrackingType,
    toggleExpanded,
    addDrop,
    removeSet,
    requestRemoveExercise,
    cancelRemoveExercise,
    confirmRemoveExercise,
    addExercise,
    createExercise,
    moveExercise,
    finish,
    requestCancel,
    closeCancel,
    confirmCancel,
  };
}
