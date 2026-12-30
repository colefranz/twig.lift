import {
  WORKOUT_COLORS,
  type WorkoutColor,
  type WorkoutTemplate,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { nextWorkoutColor } from './workout-color';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function template(
  color: WorkoutColor,
  deletedAt: string | null = null,
): Pick<WorkoutTemplate, 'color' | 'deletedAt'> {
  return { color, deletedAt };
}

describe('nextWorkoutColor', () => {
  it('picks the first unused palette color', () => {
    expect(nextWorkoutColor([])).toBe('rose');
    expect(nextWorkoutColor([template('rose'), template('coral')])).toBe(
      'amber',
    );
    expect(nextWorkoutColor([template('rose'), template('amber')])).toBe(
      'coral',
    );
  });

  it('cycles through the least-used color when all colors are taken', () => {
    const allTaken = WORKOUT_COLORS.map((color) => template(color));

    expect(nextWorkoutColor(allTaken)).toBe('rose');
    expect(nextWorkoutColor([...allTaken, template('coral')])).toBe('rose');
    expect(
      nextWorkoutColor([...allTaken, template('rose'), template('coral')]),
    ).toBe('amber');
  });

  it('ignores soft-deleted templates', () => {
    expect(nextWorkoutColor([template('rose', TIMESTAMP)])).toBe('rose');
    expect(
      nextWorkoutColor([template('rose'), template('coral', TIMESTAMP)]),
    ).toBe('coral');
  });
});
