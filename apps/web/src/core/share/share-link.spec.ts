import {
  normalizeExerciseName,
  type ExerciseRecord,
  type WorkoutTemplate,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  createSharedWorkoutLink,
  prepareSharedWorkoutLinks,
} from './share-link';
import {
  SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE,
  decodeSharedWorkout,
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

const exercises = [
  exercise('ex-1', 'Bench Press', 'weight_reps'),
  exercise('ex-2', 'Plank', 'time'),
  exercise('ex-3', 'Row', 'reps_only'),
];

const template = { name: 'Push day', exerciseIds: ['ex-3', 'ex-1'] };

function workoutTemplate(
  id: string,
  name: string,
  exerciseIds: string[],
): WorkoutTemplate {
  return {
    id,
    name,
    color: 'rose',
    exerciseIds,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
  };
}

describe('createSharedWorkoutLink', () => {
  it('encodes the template in exercise order into an absolute link', async () => {
    const link = await createSharedWorkoutLink(
      template,
      exercises,
      'https://example.com/',
      '',
    );

    const url = new URL(link);
    expect(url.origin).toBe('https://example.com');
    expect(url.pathname).toBe('/create/');
    const code = url.searchParams.get('share');
    expect(code).toBeTruthy();
    await expect(decodeSharedWorkout(code ?? '')).resolves.toEqual({
      version: 1,
      name: 'Push day',
      exercises: [
        { name: 'Row', trackingType: 'reps_only' },
        { name: 'Bench Press', trackingType: 'weight_reps' },
      ],
    });
  });

  it('includes an explicit base path', async () => {
    const link = await createSharedWorkoutLink(
      template,
      exercises,
      'https://example.com',
      '/repo',
    );

    expect(link.startsWith('https://example.com/repo/create/?share=')).toBe(
      true,
    );
  });
});

describe('prepareSharedWorkoutLinks', () => {
  it('prepares ready links and preserves missing exercise errors', async () => {
    const templates = [
      workoutTemplate('tpl-1', 'Push day', ['ex-3', 'ex-1']),
      workoutTemplate('tpl-2', 'Broken day', ['missing']),
    ];

    const prepared = await prepareSharedWorkoutLinks(
      templates,
      exercises,
      'https://example.com',
      '/repo',
    );

    const ready = prepared.get('tpl-1');
    expect(ready?.status).toBe('ready');
    if (ready?.status === 'ready') {
      const url = new URL(ready.url);
      expect(url.origin).toBe('https://example.com');
      expect(url.pathname).toBe('/repo/create/');
      const code = url.searchParams.get('share');
      await expect(decodeSharedWorkout(code ?? '')).resolves.toMatchObject({
        name: 'Push day',
        exercises: [
          { name: 'Row', trackingType: 'reps_only' },
          { name: 'Bench Press', trackingType: 'weight_reps' },
        ],
      });
    }
    expect(prepared.get('tpl-2')).toEqual({
      status: 'error',
      message: SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE,
    });
  });
});
