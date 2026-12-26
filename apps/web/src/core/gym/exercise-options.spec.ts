import {
  RECORD_NAME_MAX_LENGTH,
  normalizeExerciseName,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildExerciseOptions,
  isExerciseOptionDisabled,
} from './exercise-options';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function exercise(id: string, name: string) {
  return {
    id,
    name,
    nameKey: normalizeExerciseName(name),
    isCustom: false,
    trackingType: 'weight_reps' as const,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

const exercises = [
  exercise('chest', 'Chest Press'),
  exercise('incline', 'Incline Chest Press'),
  exercise('bench', 'Barbell Bench Press'),
];

describe('buildExerciseOptions', () => {
  it('ranks existing matches by fuzzy relevance and marks added options', () => {
    const options = buildExerciseOptions(exercises, ['chest'], 'chest');

    expect(
      options.map((option) =>
        option.type === 'exercise'
          ? { id: option.exercise.id, added: option.added }
          : option.label,
      ),
    ).toEqual([
      { id: 'chest', added: true },
      { id: 'incline', added: false },
      'chest (new item)',
    ]);
    expect(buildExerciseOptions(exercises, [], 'chs prs')[0]).toMatchObject({
      type: 'exercise',
      exercise: { id: 'chest' },
    });
  });

  it('shows all exercises for a blank query without a create option', () => {
    const options = buildExerciseOptions(exercises, [], '   ');

    expect(options.map((option) => option.label)).toEqual([
      'Chest Press',
      'Incline Chest Press',
      'Barbell Bench Press',
    ]);
    expect(options.some((option) => option.type === 'create')).toBe(false);
  });

  it('appends a trimmed create option only for new names within the limit', () => {
    const options = buildExerciseOptions(exercises, [], '  New Lift  ');
    const create = options.at(-1);

    expect(create).toMatchObject({
      type: 'create',
      name: 'New Lift',
      label: 'New Lift (new item)',
      key: 'create:new lift',
    });
    expect(
      buildExerciseOptions(exercises, [], '  CHEST   press ').some(
        (option) => option.type === 'create',
      ),
    ).toBe(false);
    const maxLengthOptions = buildExerciseOptions(
      exercises,
      [],
      'A'.repeat(RECORD_NAME_MAX_LENGTH),
    );
    expect(maxLengthOptions.at(-1)).toMatchObject({ type: 'create' });
    expect(
      buildExerciseOptions(
        exercises,
        [],
        'A'.repeat(RECORD_NAME_MAX_LENGTH + 1),
      ).some((option) => option.type === 'create'),
    ).toBe(false);
  });
});

describe('isExerciseOptionDisabled', () => {
  it('disables added exercises but not available ones or the create option', () => {
    const options = buildExerciseOptions(exercises, ['chest'], 'chest');
    const added = options.find(
      (option) => option.type === 'exercise' && option.added,
    );
    const available = options.find(
      (option) => option.type === 'exercise' && !option.added,
    );
    const create = options.find((option) => option.type === 'create');

    expect(added).toBeDefined();
    expect(available).toBeDefined();
    expect(create).toBeDefined();
    expect(isExerciseOptionDisabled(added!)).toBe(true);
    expect(isExerciseOptionDisabled(available!)).toBe(false);
    expect(isExerciseOptionDisabled(create!)).toBe(false);
  });
});
