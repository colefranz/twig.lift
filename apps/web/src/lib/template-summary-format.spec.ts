import { describe, expect, it } from 'vitest';
import {
  formatExercisePreview,
  formatLastDone,
  formatWorkoutCount,
} from './template-summary-format';

const NOW = new Date('2026-01-10T12:00:00.000Z');

describe('formatExercisePreview', () => {
  it('lists exercises and summarizes overflow', () => {
    expect(formatExercisePreview(['Bench Press', 'Squat'])).toBe(
      'Bench Press, Squat',
    );
    expect(formatExercisePreview(['A', 'B', 'C', 'D', 'E'])).toBe(
      'A, B, C +2 more',
    );
    expect(formatExercisePreview([])).toBe('No exercises');
  });
});

describe('template summary formatting', () => {
  it('formats recency and counts', () => {
    expect(formatLastDone('2026-01-08T12:00:00.000Z', NOW)).toBe(
      'Last done 2d ago',
    );
    expect(formatLastDone(null, NOW)).toBe('Not done yet');
    expect(formatWorkoutCount(1)).toBe('1 workout');
    expect(formatWorkoutCount(4)).toBe('4 workouts');
  });
});
