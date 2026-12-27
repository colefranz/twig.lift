'use client';

import type {
  ExerciseRecord,
  SessionExercise,
  TrackingType,
} from '@branz/contracts';
import { useMemo, type ReactNode } from 'react';
import type { SessionSetDescription } from '../../core/gym/session-format';
import { SessionExerciseCard } from './SessionExerciseCard';

export interface SessionExerciseContext {
  readonly exerciseEntry: SessionExercise;
  readonly exercise: ExerciseRecord | undefined;
  readonly exerciseName: string;
  readonly trackingType: TrackingType;
}

export interface SessionExerciseListProps {
  readonly exercises: readonly SessionExercise[];
  readonly catalog: readonly ExerciseRecord[];
  readonly expandedIds: ReadonlySet<string>;
  readonly onToggle: (sessionExerciseId: string) => void;
  readonly structuralDisabled: boolean;
  readonly onMove?: (sessionExerciseId: string, toIndex: number) => void;
  readonly onRemove?: (sessionExerciseId: string, exerciseName: string) => void;
  readonly renderTrackingTypeControl?: (
    context: SessionExerciseContext,
  ) => ReactNode;
  readonly renderSetRow: (
    description: SessionSetDescription,
    context: SessionExerciseContext,
    suggestedWeight: number | null,
  ) => ReactNode;
}

export function SessionExerciseList({
  exercises,
  catalog,
  expandedIds,
  onToggle,
  structuralDisabled,
  onMove,
  onRemove,
  renderTrackingTypeControl,
  renderSetRow,
}: SessionExerciseListProps) {
  const exerciseById = useMemo(
    () => new Map(catalog.map((exercise) => [exercise.id, exercise] as const)),
    [catalog],
  );

  return (
    <>
      {exercises.map((exerciseEntry, index) => {
        const exercise = exerciseById.get(exerciseEntry.exerciseId);
        const exerciseName = exercise?.name ?? 'Unknown exercise';
        const trackingType = exerciseEntry.trackingType;
        const context: SessionExerciseContext = {
          exerciseEntry,
          exercise,
          exerciseName,
          trackingType,
        };
        return (
          <SessionExerciseCard
            key={exerciseEntry.id}
            exerciseEntry={exerciseEntry}
            exerciseName={exerciseName}
            index={index}
            exerciseCount={exercises.length}
            expanded={expandedIds.has(exerciseEntry.id)}
            structuralDisabled={structuralDisabled}
            onToggle={() => onToggle(exerciseEntry.id)}
            onMove={
              onMove
                ? (toIndex) => onMove(exerciseEntry.id, toIndex)
                : undefined
            }
            onRemove={
              onRemove
                ? () => onRemove(exerciseEntry.id, exerciseName)
                : undefined
            }
            trackingTypeControl={renderTrackingTypeControl?.(context) ?? null}
            renderSetRow={(description, suggestedWeight) =>
              renderSetRow(description, context, suggestedWeight)
            }
          />
        );
      })}
    </>
  );
}
