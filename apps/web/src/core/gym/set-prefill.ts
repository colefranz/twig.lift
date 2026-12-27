import {
  DEFAULT_TRACKING_TYPE,
  isSessionSetFilled,
  type SessionSet,
  type TrackingType,
} from '@branz/contracts';

export interface SetPrefillCapability {
  readonly prefillWeight: boolean;
}

export const SET_PREFILL_CAPABILITIES = {
  weight_reps: { prefillWeight: true },
  reps_only: { prefillWeight: false },
  time: { prefillWeight: false },
} as const satisfies Record<TrackingType, SetPrefillCapability>;

export interface SuggestedWeightInput {
  readonly trackingType?: TrackingType;
  readonly sets: readonly SessionSet[];
  readonly targetSetId: string;
  readonly lastPerformanceSets?: readonly SessionSet[] | null;
}

function precedingFilledWorkingSet(
  sets: readonly SessionSet[],
  targetIndex: number,
  trackingType: TrackingType,
): SessionSet | null {
  for (let index = targetIndex - 1; index >= 0; index -= 1) {
    const set = sets[index]!;
    if (set.parentSetId === null && isSessionSetFilled(set, trackingType)) {
      return set;
    }
  }
  return null;
}

function lastWorkingSetWeight(
  sets: readonly SessionSet[] | null | undefined,
): number | null {
  if (!sets) {
    return null;
  }
  for (let index = sets.length - 1; index >= 0; index -= 1) {
    const set = sets[index]!;
    if (set.parentSetId === null) {
      return set.weight;
    }
  }
  return null;
}

export function suggestedWeightForSet({
  trackingType,
  sets,
  targetSetId,
  lastPerformanceSets,
}: SuggestedWeightInput): number | null {
  const resolvedTrackingType = trackingType ?? DEFAULT_TRACKING_TYPE;
  const capability = SET_PREFILL_CAPABILITIES[resolvedTrackingType];
  if (!capability?.prefillWeight) {
    return null;
  }
  const targetIndex = sets.findIndex((set) => set.id === targetSetId);
  if (targetIndex === -1) {
    return null;
  }
  const target = sets[targetIndex]!;
  if (
    target.parentSetId !== null ||
    isSessionSetFilled(target, resolvedTrackingType)
  ) {
    return null;
  }
  const preceding = precedingFilledWorkingSet(
    sets,
    targetIndex,
    resolvedTrackingType,
  );
  if (preceding) {
    return preceding.weight;
  }
  return lastWorkingSetWeight(lastPerformanceSets);
}
