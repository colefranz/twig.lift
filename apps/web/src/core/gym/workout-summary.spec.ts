import type {
  ExerciseRecord,
  SessionExercise,
  SessionSet,
  TrackingType,
  WorkoutSession,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { summarizeWorkout } from './workout-summary';

const BENCH_ID = '11111111-1111-4111-8111-111111111111';
const SQUAT_ID = '22222222-2222-4222-8222-222222222222';
const PULLUP_ID = '33333333-3333-4333-8333-333333333333';
const PLANK_ID = '44444444-4444-4444-8444-444444444444';

function set(
  id: string,
  {
    weight = null,
    reps = null,
    duration = null,
    parentSetId = null,
  }: Partial<Omit<SessionSet, 'id'>> = {},
): SessionSet {
  return { id, weight, reps, duration, parentSetId };
}

function exercise(
  id: string,
  exerciseId: string,
  trackingType: TrackingType,
  sets: readonly SessionSet[],
): SessionExercise {
  return { id, exerciseId, trackingType, sets: [...sets] };
}

function session(
  id: string,
  completedAt: string,
  exercises: readonly SessionExercise[],
): WorkoutSession {
  return {
    id,
    templateId: null,
    name: 'Workout',
    color: 'rose',
    status: 'completed',
    startedAt: new Date(Date.parse(completedAt) - 20 * 60_000).toISOString(),
    completedAt,
    deletedAt: null,
    updatedAt: completedAt,
    exercises: [...exercises],
  };
}

const catalog: ExerciseRecord[] = [
  {
    id: BENCH_ID,
    name: 'Bench Press',
    nameKey: 'bench press',
    isCustom: true,
    trackingType: 'weight_reps',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: PLANK_ID,
    name: 'Plank',
    nameKey: 'plank',
    isCustom: true,
    trackingType: 'time',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: PULLUP_ID,
    name: 'Pull-up',
    nameKey: 'pull-up',
    isCustom: true,
    trackingType: 'reps_only',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('summarizeWorkout', () => {
  it('totals volume, reps, sets, exercises, timed holds, and duration', () => {
    const current = session('current', '2026-01-10T18:42:30.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 100, reps: 5 }),
        set('b2', { weight: 110, reps: 3 }),
        set('b3', { weight: 80, reps: 8, parentSetId: 'b2' }),
      ]),
      exercise('squat', SQUAT_ID, 'weight_reps', []),
      exercise('pullup', PULLUP_ID, 'reps_only', [
        set('p1', { reps: 10 }),
        set('p2', { reps: 8 }),
      ]),
      exercise('plank', PLANK_ID, 'time', [
        set('t1', { duration: 60 }),
        set('t2', { duration: 90 }),
      ]),
    ]);

    expect(summarizeWorkout(current, [], catalog)).toMatchObject({
      totalVolume: 1470,
      totalReps: 34,
      totalSets: 7,
      exerciseCount: 3,
      timeUnderTensionSeconds: 150,
      durationSeconds: 1200,
    });
  });

  it('awards records only against earlier completed sessions', () => {
    const earlier = session('earlier', '2026-01-08T18:00:00.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 100, reps: 5 }),
      ]),
      exercise('pullup', PULLUP_ID, 'reps_only', [set('p1', { reps: 8 })]),
      exercise('plank', PLANK_ID, 'time', [set('t1', { duration: 60 })]),
    ]);
    const later = session('later', '2026-01-12T18:00:00.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 200, reps: 5 }),
      ]),
    ]);
    const current = session('current', '2026-01-10T18:00:00.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 105, reps: 5 }),
      ]),
      exercise('pullup', PULLUP_ID, 'reps_only', [set('p1', { reps: 8 })]),
      exercise('plank', PLANK_ID, 'time', [set('t1', { duration: 75 })]),
    ]);

    const result = summarizeWorkout(current, [later, earlier], catalog);

    expect(result.personalRecords).toEqual([
      {
        exerciseId: BENCH_ID,
        exerciseName: 'Bench Press',
        kind: 'weight',
        value: 105,
      },
      {
        exerciseId: PLANK_ID,
        exerciseName: 'Plank',
        kind: 'duration',
        value: 75,
      },
    ]);
  });

  it('does not award records for a first performance or a tie', () => {
    const earlier = session('earlier', '2026-01-08T18:00:00.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 100, reps: 5 }),
      ]),
    ]);
    const current = session('current', '2026-01-10T18:00:00.000Z', [
      exercise('bench', BENCH_ID, 'weight_reps', [
        set('b1', { weight: 100, reps: 5 }),
      ]),
      exercise('plank', PLANK_ID, 'time', [set('t1', { duration: 75 })]),
    ]);

    expect(
      summarizeWorkout(current, [earlier], catalog).personalRecords,
    ).toEqual([]);
  });
});
