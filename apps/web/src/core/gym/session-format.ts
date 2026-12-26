import {
  DEFAULT_TRACKING_TYPE,
  isSessionSetComplete,
  isSessionSetFilled,
  type SessionSet,
  type TrackingType,
} from '@branz/contracts';

export type SessionSetKind = 'working' | 'drop';

interface SessionSetDescriptionBase {
  readonly set: SessionSet;
  readonly isTrailingPlaceholder: boolean;
  readonly filled: boolean;
  readonly canDelete: boolean;
  readonly canAddDrop: boolean;
}

export interface WorkingSetDescription extends SessionSetDescriptionBase {
  readonly kind: 'working';
  readonly setNumber: number;
  readonly parentSetNumber: null;
  readonly dropNumber: null;
}

export interface DropSetDescription extends SessionSetDescriptionBase {
  readonly kind: 'drop';
  readonly setNumber: null;
  readonly parentSetNumber: number | null;
  readonly dropNumber: number;
}

export type SessionSetDescription = WorkingSetDescription | DropSetDescription;

export type PerformanceSet = {
  readonly weight?: number | null;
  readonly reps?: number | null;
  readonly duration?: number | null;
};

export function describeSessionSets(
  sets: readonly SessionSet[],
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): SessionSetDescription[] {
  const workingNumbers = new Map<string, number>();
  const dropCounts = new Map<string, number>();
  let workingCount = 0;

  return sets.map((set, index): SessionSetDescription => {
    const filled = isSessionSetFilled(set, trackingType);
    if (set.parentSetId === null) {
      workingCount += 1;
      workingNumbers.set(set.id, workingCount);
      const isTrailingSet = index === sets.length - 1;
      const isTrailingPlaceholder =
        isTrailingSet && !isSessionSetComplete(set, trackingType);
      return {
        set,
        kind: 'working',
        setNumber: workingCount,
        parentSetNumber: null,
        dropNumber: null,
        isTrailingPlaceholder,
        filled,
        canDelete: !isTrailingSet,
        canAddDrop: filled && !isTrailingSet,
      };
    }

    const parentSetId = set.parentSetId;
    const parentSetNumber = workingNumbers.get(parentSetId) ?? null;
    const dropNumber = (dropCounts.get(parentSetId) ?? 0) + 1;
    dropCounts.set(parentSetId, dropNumber);
    return {
      set,
      kind: 'drop',
      setNumber: null,
      parentSetNumber,
      dropNumber,
      isTrailingPlaceholder: false,
      filled,
      canDelete: true,
      canAddDrop: false,
    };
  });
}

export function countLoggedWorkingSets(
  sets: readonly SessionSet[],
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): number {
  let count = 0;
  for (const set of sets) {
    if (set.parentSetId === null && isSessionSetFilled(set, trackingType)) {
      count += 1;
    }
  }
  return count;
}

export function formatPerformanceSet(
  set: PerformanceSet,
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): string {
  switch (trackingType) {
    case 'weight_reps': {
      if (set.weight == null && set.reps == null) {
        return '—';
      }
      const load = set.weight == null ? 'BW' : String(set.weight);
      const reps = set.reps == null ? '—' : String(set.reps);
      return `${load}×${reps}`;
    }
    case 'reps_only':
      return set.reps == null ? '—' : `${set.reps} reps`;
    case 'time':
      return set.duration == null ? '—' : `${set.duration}s`;
  }
}

export function formatLastPerformance(
  sets: readonly PerformanceSet[] | null | undefined,
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): string | null {
  if (!sets || sets.length === 0) {
    return null;
  }
  return sets.map((set) => formatPerformanceSet(set, trackingType)).join(', ');
}
