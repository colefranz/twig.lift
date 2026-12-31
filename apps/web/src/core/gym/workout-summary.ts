import {
  isSessionSetComplete,
  isSessionSetFilled,
  type ExerciseRecord,
  type TrackingType,
  type WorkoutSession,
} from '@branz/contracts';
import { sessionTimestamp } from './session-calendar';

export type PersonalRecordKind = 'weight' | 'reps' | 'duration';

export interface PersonalRecord {
  readonly exerciseId: string;
  readonly exerciseName: string;
  readonly kind: PersonalRecordKind;
  readonly value: number;
}

export interface WorkoutSummary {
  readonly durationSeconds: number;
  readonly totalVolume: number;
  readonly totalReps: number;
  readonly totalSets: number;
  readonly exerciseCount: number;
  readonly timeUnderTensionSeconds: number;
  readonly personalRecords: readonly PersonalRecord[];
}

function performanceValue(
  set: {
    readonly weight: number | null;
    readonly reps: number | null;
    readonly duration: number | null;
  },
  trackingType: TrackingType,
): number | null {
  if (!isSessionSetComplete(set, trackingType)) {
    return null;
  }
  switch (trackingType) {
    case 'weight_reps':
      return set.weight;
    case 'reps_only':
      return set.reps;
    case 'time':
      return set.duration;
  }
}

function recordKind(trackingType: TrackingType): PersonalRecordKind {
  switch (trackingType) {
    case 'weight_reps':
      return 'weight';
    case 'reps_only':
      return 'reps';
    case 'time':
      return 'duration';
  }
}

function bestValues(
  sessions: readonly WorkoutSession[],
): ReadonlyMap<string, number> {
  const best = new Map<string, number>();
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      for (const set of exercise.sets) {
        const value = performanceValue(set, exercise.trackingType);
        if (value === null) {
          continue;
        }
        const key = `${exercise.exerciseId}:${exercise.trackingType}`;
        best.set(key, Math.max(best.get(key) ?? value, value));
      }
    }
  }
  return best;
}

function isEarlierSession(
  candidate: WorkoutSession,
  session: WorkoutSession,
): boolean {
  const candidateTime = Date.parse(sessionTimestamp(candidate));
  const sessionTime = Date.parse(sessionTimestamp(session));
  if (candidateTime !== sessionTime) {
    return candidateTime < sessionTime;
  }
  return candidate.id < session.id;
}

export function summarizeWorkout(
  session: WorkoutSession,
  history: readonly WorkoutSession[],
  exercises: readonly ExerciseRecord[],
): WorkoutSummary {
  const startedAt = Date.parse(session.startedAt);
  const completedAt = session.completedAt
    ? Date.parse(session.completedAt)
    : startedAt;
  const durationSeconds = Number.isFinite(startedAt + completedAt)
    ? Math.max(0, Math.floor((completedAt - startedAt) / 1000))
    : 0;
  const namesById = new Map(
    exercises.map((exercise) => [exercise.id, exercise.name]),
  );
  const priorBest = bestValues(
    history.filter(
      (candidate) =>
        candidate.status === 'completed' &&
        candidate.id !== session.id &&
        isEarlierSession(candidate, session),
    ),
  );

  let totalVolume = 0;
  let totalReps = 0;
  let totalSets = 0;
  let exerciseCount = 0;
  let timeUnderTensionSeconds = 0;
  const personalRecords: PersonalRecord[] = [];

  for (const exercise of session.exercises) {
    let exerciseBest: number | null = null;
    let filledCount = 0;

    for (const set of exercise.sets) {
      if (!isSessionSetFilled(set, exercise.trackingType)) {
        continue;
      }
      filledCount += 1;
      if (set.reps !== null) {
        totalReps += set.reps;
      }
      if (set.weight !== null && set.reps !== null) {
        totalVolume += set.weight * set.reps;
      }
      if (exercise.trackingType === 'time' && set.duration !== null) {
        timeUnderTensionSeconds += set.duration;
      }
      const value = performanceValue(set, exercise.trackingType);
      if (value !== null) {
        exerciseBest = Math.max(exerciseBest ?? value, value);
      }
    }

    if (filledCount === 0) {
      continue;
    }
    totalSets += filledCount;
    exerciseCount += 1;

    if (exerciseBest === null) {
      continue;
    }
    const previous =
      priorBest.get(`${exercise.exerciseId}:${exercise.trackingType}`) ?? null;
    if (previous !== null && exerciseBest > previous) {
      personalRecords.push({
        exerciseId: exercise.exerciseId,
        exerciseName: namesById.get(exercise.exerciseId) ?? exercise.exerciseId,
        kind: recordKind(exercise.trackingType),
        value: exerciseBest,
      });
    }
  }

  return {
    durationSeconds,
    totalVolume,
    totalReps,
    totalSets,
    exerciseCount,
    timeUnderTensionSeconds,
    personalRecords,
  };
}
