import { normalizeExerciseName, type ExerciseRecord } from '@branz/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  copySharedWorkoutLink,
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

describe('copySharedWorkoutLink', () => {
  it('copies the absolute share link to the clipboard', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(
      async () => undefined,
    );

    await copySharedWorkoutLink(
      template,
      exercises,
      'https://example.com',
      { writeText },
      '',
    );

    expect(writeText).toHaveBeenCalledOnce();
    const [link] = writeText.mock.calls[0]!;
    expect(link.startsWith('https://example.com/create/?share=')).toBe(true);
  });

  it('rejects a missing exercise without writing to the clipboard', async () => {
    const writeText = vi.fn(async () => undefined);

    await expect(
      copySharedWorkoutLink(
        { name: 'Push day', exerciseIds: ['ex-1', 'missing'] },
        exercises,
        'https://example.com',
        { writeText },
        '',
      ),
    ).rejects.toThrow(SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('propagates clipboard write failures', async () => {
    const failure = new Error('denied');

    await expect(
      copySharedWorkoutLink(
        template,
        exercises,
        'https://example.com',
        {
          writeText: async () => {
            throw failure;
          },
        },
        '',
      ),
    ).rejects.toBe(failure);
  });
});

describe('prepareSharedWorkoutLinks', () => {
  it('prepares ready links and preserves missing exercise errors', async () => {
    const templates = [
      { id: 'tpl-1', name: 'Push day', exerciseIds: ['ex-3', 'ex-1'] },
      { id: 'tpl-2', name: 'Broken day', exerciseIds: ['missing'] },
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
