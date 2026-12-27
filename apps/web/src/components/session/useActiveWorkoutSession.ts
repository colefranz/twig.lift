'use client';

import type {
  ExerciseRecord,
  TrackingType,
  WorkoutSession,
} from '@branz/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEndSession } from '../../hooks/useEndSession';
import { useFindOrCreateExercise } from '../../hooks/useGymCommands';
import { useSessionCommandQueue } from '../../hooks/useSessionCommandQueue';
import {
  useSessionSetCommit,
  type CommitSetField,
} from '../../hooks/useSessionSetCommit';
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
  const [localExercises, setLocalExercises] = useState<
    Record<string, ExerciseRecord>
  >({});
  const {
    expandedIds,
    toggle: toggleExpanded,
    expand: expandExercise,
  } = useExpandedExerciseIds(session.exercises.map((exercise) => exercise.id));
  const [actionError, setActionError] = useState<string | null>(null);
  const [removeExerciseTarget, setRemoveExerciseTarget] =
    useState<RemoveExerciseTarget | null>(null);
  const [structuralPending, setStructuralPending] = useState(false);
  const [trackingPendingIds, setTrackingPendingIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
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

  const commitSetField = useSessionSetCommit({
    ending,
    queue,
    onError: setActionError,
  });

  const mergedExercises = useMemo(() => {
    const extras = Object.values(localExercises);
    if (extras.length === 0) {
      return exercises;
    }
    const known = new Set(exercises.map((exercise) => exercise.id));
    return [
      ...exercises,
      ...extras.filter((exercise) => !known.has(exercise.id)),
    ];
  }, [exercises, localExercises]);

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

  const rememberExercise = (exercise: ExerciseRecord) => {
    setLocalExercises((previous) => {
      if (previous[exercise.id] === exercise) {
        return previous;
      }
      return { ...previous, [exercise.id]: exercise };
    });
  };

  const changeTrackingType = (
    exerciseId: string,
    trackingType: TrackingType,
  ) => {
    if (ending || trackingPendingIds.has(exerciseId)) {
      return;
    }
    setActionError(null);
    setTrackingPendingIds((previous) => new Set(previous).add(exerciseId));
    void queue
      .setTrackingType(exerciseId, trackingType)
      .then(
        (updated) => {
          rememberExercise(updated);
        },
        (error: unknown) => {
          setActionError(
            commandErrorMessage(error, 'Could not update tracking type.'),
          );
        },
      )
      .finally(() => {
        setTrackingPendingIds((previous) => {
          const next = new Set(previous);
          next.delete(exerciseId);
          return next;
        });
      });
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
    changeTrackingType,
    toggleExpanded,
    addDrop,
    removeSet,
    requestRemoveExercise,
    cancelRemoveExercise,
    confirmRemoveExercise,
    addExercise,
    createExercise,
    finish,
    requestCancel,
    closeCancel,
    confirmCancel,
  };
}
