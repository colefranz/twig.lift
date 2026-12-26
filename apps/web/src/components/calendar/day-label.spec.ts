import { describe, expect, it } from 'vitest';
import { formatDayLabel, formatDayWorkoutLabel } from './day-label';

function expectedDateLabel(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

describe('day labels', () => {
  it('includes the full date and workout count', () => {
    const dateLabel = expectedDateLabel(new Date(2026, 2, 5));

    expect(formatDayLabel('2026-03-05')).toBe(dateLabel);
    expect(formatDayWorkoutLabel('2026-03-05', 1)).toBe(
      `${dateLabel}, 1 workout`,
    );
    expect(formatDayWorkoutLabel('2026-03-05', 2)).toBe(
      `${dateLabel}, 2 workouts`,
    );
  });
});
