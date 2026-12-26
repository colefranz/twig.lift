import { describe, expect, it } from 'vitest';
import { formatExerciseCount } from './format-exercise-count';

describe('formatExerciseCount', () => {
  it('singularizes one and pluralizes many', () => {
    expect(formatExerciseCount(1)).toBe('1 exercise');
    expect(formatExerciseCount(2)).toBe('2 exercises');
  });
});
