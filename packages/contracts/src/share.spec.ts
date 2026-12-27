import { describe, expect, it } from 'vitest';
import { RECORD_NAME_MAX_LENGTH } from './gym.js';
import { sharedWorkoutSchema, type SharedWorkout } from './share.js';

function workout(overrides: Partial<SharedWorkout> = {}): SharedWorkout {
  return {
    version: 1,
    name: 'Push day',
    exercises: [{ name: 'Bench Press', trackingType: 'weight_reps' }],
    ...overrides,
  };
}

describe('sharedWorkoutSchema', () => {
  it('accepts a valid wire payload', () => {
    const payload = workout({
      exercises: [
        { name: 'Bench Press', trackingType: 'weight_reps' },
        { name: 'Plank', trackingType: 'time' },
      ],
    });

    expect(sharedWorkoutSchema.parse(payload)).toEqual(payload);
  });

  it('trims names and rejects empty names', () => {
    const parsed = sharedWorkoutSchema.parse(
      workout({
        name: '  Push day  ',
        exercises: [{ name: '  Bench Press  ', trackingType: 'reps_only' }],
      }),
    );

    expect(parsed.name).toBe('Push day');
    expect(parsed.exercises[0]?.name).toBe('Bench Press');
    expect(
      sharedWorkoutSchema.safeParse(workout({ name: '   ' })).success,
    ).toBe(false);
    expect(
      sharedWorkoutSchema.safeParse(
        workout({ exercises: [{ name: '  ', trackingType: 'time' }] }),
      ).success,
    ).toBe(false);
  });

  it('rejects names over the maximum length and empty exercise lists', () => {
    const maxName = 'a'.repeat(RECORD_NAME_MAX_LENGTH);

    expect(
      sharedWorkoutSchema.safeParse(workout({ name: maxName })).success,
    ).toBe(true);
    expect(
      sharedWorkoutSchema.safeParse(workout({ name: `${maxName}a` })).success,
    ).toBe(false);
    expect(
      sharedWorkoutSchema.safeParse(
        workout({ exercises: [{ name: `${maxName}a`, trackingType: 'time' }] }),
      ).success,
    ).toBe(false);
    expect(
      sharedWorkoutSchema.safeParse(workout({ exercises: [] })).success,
    ).toBe(false);
  });

  it('rejects unsupported versions and tracking types', () => {
    expect(
      sharedWorkoutSchema.safeParse({ ...workout(), version: 2 }).success,
    ).toBe(false);
    expect(
      sharedWorkoutSchema.safeParse(
        workout({
          exercises: [
            {
              name: 'Bench Press',
              trackingType: 'distance',
            } as unknown as SharedWorkout['exercises'][number],
          ],
        }),
      ).success,
    ).toBe(false);
  });

  it('rejects unknown keys on the workout and its exercises', () => {
    expect(
      sharedWorkoutSchema.safeParse({ ...workout(), id: 'template-1' }).success,
    ).toBe(false);
    expect(
      sharedWorkoutSchema.safeParse({
        ...workout(),
        exercises: [
          { name: 'Bench Press', trackingType: 'weight_reps', id: 'ex-1' },
        ],
      }).success,
    ).toBe(false);
  });

  it('rejects duplicate exercise names after normalization', () => {
    const parsed = sharedWorkoutSchema.safeParse(
      workout({
        exercises: [
          { name: 'Bench Press', trackingType: 'weight_reps' },
          { name: '  bench   press ', trackingType: 'weight_reps' },
        ],
      }),
    );

    expect(parsed.success).toBe(false);
  });
});
