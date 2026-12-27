'use client';

import type { ExerciseRecord, TrackingType } from '@branz/contracts';
import { useState } from 'react';

export interface UseTrackingTypeChangeOptions {
  readonly blocked: boolean;
  readonly apply: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => Promise<ExerciseRecord>;
  readonly onStart: () => void;
  readonly onSuccess?: (exercise: ExerciseRecord) => void;
  readonly onError: (error: unknown) => void;
}

export interface TrackingTypeChange {
  readonly trackingPendingIds: ReadonlySet<string>;
  readonly changeTrackingType: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => void;
}

export function useTrackingTypeChange({
  blocked,
  apply,
  onStart,
  onSuccess,
  onError,
}: UseTrackingTypeChangeOptions): TrackingTypeChange {
  const [trackingPendingIds, setTrackingPendingIds] = useState<
    ReadonlySet<string>
  >(() => new Set());

  const changeTrackingType = (
    exerciseId: string,
    trackingType: TrackingType,
  ) => {
    if (blocked || trackingPendingIds.has(exerciseId)) {
      return;
    }
    onStart();
    setTrackingPendingIds((previous) => new Set(previous).add(exerciseId));
    void apply(exerciseId, trackingType)
      .then(
        (exercise) => {
          onSuccess?.(exercise);
        },
        (error: unknown) => {
          onError(error);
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

  return { trackingPendingIds, changeTrackingType };
}
