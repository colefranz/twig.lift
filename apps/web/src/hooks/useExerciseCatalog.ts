'use client';

import type { ExerciseRecord } from '@branz/contracts';
import { useMemo, useState } from 'react';

export interface ExerciseCatalog {
  readonly mergedExercises: readonly ExerciseRecord[];
  readonly rememberExercise: (exercise: ExerciseRecord) => void;
}

export function useExerciseCatalog(
  exercises: readonly ExerciseRecord[],
): ExerciseCatalog {
  const [localExercises, setLocalExercises] = useState<
    Record<string, ExerciseRecord>
  >({});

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

  const rememberExercise = (exercise: ExerciseRecord) => {
    setLocalExercises((previous) => {
      if (previous[exercise.id] === exercise) {
        return previous;
      }
      return { ...previous, [exercise.id]: exercise };
    });
  };

  return { mergedExercises, rememberExercise };
}
