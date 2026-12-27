import {
  normalizeExerciseName,
  type ExerciseRecord,
  type SharedWorkout,
} from '@branz/contracts';
import { createTransferCodec } from '@branz/local-first/backup';
import { describe, expect, it } from 'vitest';
import { APP_ERROR_CODES } from '../app-error';
import {
  EMPTY_SHARED_WORKOUT_MESSAGE,
  INVALID_SHARED_WORKOUT_MESSAGE,
  SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE,
  SHARED_WORKOUT_TRANSFER_PREFIX,
  buildSharedWorkout,
  decodeSharedWorkout,
  draftFromSharedWorkout,
  encodeSharedWorkout,
  mergeExerciseCatalog,
  sharedWorkoutPath,
  sharedWorkoutUrl,
} from './shared-workout';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function exercise(
  id: string,
  name: string,
  trackingType: ExerciseRecord['trackingType'],
): ExerciseRecord {
  return {
    id,
    name,
    nameKey: normalizeExerciseName(name),
    isCustom: false,
    trackingType,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

const workout: SharedWorkout = {
  version: 1,
  name: 'Push day',
  exercises: [
    { name: 'Bench Press', trackingType: 'weight_reps' },
    { name: 'Plank', trackingType: 'time' },
  ],
};

describe('shared workout codec', () => {
  it('round-trips a shared workout with the workout prefix', async () => {
    const code = await encodeSharedWorkout(workout);

    expect(code.startsWith(SHARED_WORKOUT_TRANSFER_PREFIX)).toBe(true);
    expect(code).not.toContain('Bench Press');
    await expect(decodeSharedWorkout(code)).resolves.toEqual(workout);
  });

  it('rejects empty and malformed share codes with friendly messages', async () => {
    await expect(decodeSharedWorkout('   ')).rejects.toMatchObject({
      message: EMPTY_SHARED_WORKOUT_MESSAGE,
      code: APP_ERROR_CODES.emptySharedWorkout,
    });
    await expect(decodeSharedWorkout('not a code')).rejects.toMatchObject({
      message: INVALID_SHARED_WORKOUT_MESSAGE,
      code: APP_ERROR_CODES.invalidSharedWorkout,
    });
    await expect(
      decodeSharedWorkout(`${SHARED_WORKOUT_TRANSFER_PREFIX}AAAA`),
    ).rejects.toMatchObject({
      message: INVALID_SHARED_WORKOUT_MESSAGE,
      code: APP_ERROR_CODES.invalidSharedWorkout,
    });
  });

  it('rejects a decodable payload that fails the shared workout schema', async () => {
    const codec = createTransferCodec({
      prefix: SHARED_WORKOUT_TRANSFER_PREFIX,
      invalidMessage: INVALID_SHARED_WORKOUT_MESSAGE,
    });
    const code = await codec.encode({
      version: 2,
      name: 'Push day',
      exercises: [{ name: 'Bench Press', trackingType: 'weight_reps' }],
    });

    await expect(decodeSharedWorkout(code)).rejects.toMatchObject({
      message: INVALID_SHARED_WORKOUT_MESSAGE,
      code: APP_ERROR_CODES.invalidSharedWorkout,
    });
  });

  it('rejects an invalid payload when encoding', async () => {
    await expect(
      encodeSharedWorkout({ ...workout, exercises: [] }),
    ).rejects.toMatchObject({
      message: INVALID_SHARED_WORKOUT_MESSAGE,
      code: APP_ERROR_CODES.invalidSharedWorkout,
    });
  });
});

describe('buildSharedWorkout', () => {
  const exercises = [
    exercise('ex-1', 'Bench Press', 'weight_reps'),
    exercise('ex-2', 'Plank', 'time'),
    exercise('ex-3', 'Row', 'reps_only'),
  ];

  it('builds a wire payload in template exercise order', () => {
    const payload = buildSharedWorkout(
      { name: 'Push day', exerciseIds: ['ex-3', 'ex-1'] },
      exercises,
    );

    expect(payload).toEqual({
      version: 1,
      name: 'Push day',
      exercises: [
        { name: 'Row', trackingType: 'reps_only' },
        { name: 'Bench Press', trackingType: 'weight_reps' },
      ],
    });
    expect(JSON.stringify(payload)).not.toContain('ex-');
  });

  it('throws a clear error when a referenced exercise is missing', () => {
    expect(() =>
      buildSharedWorkout(
        { name: 'Push day', exerciseIds: ['ex-1', 'missing'] },
        exercises,
      ),
    ).toThrow(SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE);
  });

  it('throws a clear error when the template has no exercises', () => {
    expect(() =>
      buildSharedWorkout({ name: 'Push day', exerciseIds: [] }, exercises),
    ).toThrow(INVALID_SHARED_WORKOUT_MESSAGE);
  });
});

describe('draftFromSharedWorkout', () => {
  it('keeps the shared workout name and resolved exercise order', () => {
    const resolved = [
      exercise('ex-9', 'Row', 'reps_only'),
      exercise('ex-4', 'Bench Press', 'weight_reps'),
    ];

    expect(draftFromSharedWorkout(workout, resolved)).toEqual({
      name: 'Push day',
      exerciseIds: ['ex-9', 'ex-4'],
    });
  });
});

describe('mergeExerciseCatalog', () => {
  it('keeps catalog authoritative and appends resolved-only exercises', () => {
    const catalog = [
      exercise('ex-1', 'Bench Press', 'time'),
      exercise('ex-2', 'Plank', 'time'),
    ];
    const resolved = [
      exercise('ex-1', 'Bench Press', 'weight_reps'),
      exercise('ex-3', 'Row', 'reps_only'),
      exercise('ex-3', 'Row', 'reps_only'),
    ];

    expect(mergeExerciseCatalog(catalog, resolved)).toEqual([
      exercise('ex-1', 'Bench Press', 'time'),
      exercise('ex-2', 'Plank', 'time'),
      exercise('ex-3', 'Row', 'reps_only'),
    ]);
  });
});

describe('shared workout links', () => {
  it('builds create paths with and without a base path', () => {
    expect(sharedWorkoutPath('code', '')).toBe('/create/?share=code');
    expect(sharedWorkoutPath('code', '/repo')).toBe('/repo/create/?share=code');
  });

  it('builds absolute share URLs with and without a base path', () => {
    expect(sharedWorkoutUrl('code', 'https://example.com', '')).toBe(
      'https://example.com/create/?share=code',
    );
    expect(sharedWorkoutUrl('code', 'https://example.com/', '/repo')).toBe(
      'https://example.com/repo/create/?share=code',
    );
  });
});
