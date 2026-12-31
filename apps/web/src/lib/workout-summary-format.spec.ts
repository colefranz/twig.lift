import { describe, expect, it } from 'vitest';
import {
  formatHoldDuration,
  formatPersonalRecord,
  formatWorkoutDuration,
  formatWorkoutVolume,
} from './workout-summary-format';

describe('workout summary formatting', () => {
  it('formats volume and workout duration', () => {
    expect(formatWorkoutVolume(12450)).toBe('12,450');
    expect(formatWorkoutVolume(12450.5)).toBe('12,450.5');
    expect(formatWorkoutDuration(45)).toBe('45s');
    expect(formatWorkoutDuration(2700)).toBe('45m');
    expect(formatWorkoutDuration(4500)).toBe('1h 15m');
  });

  it('formats holds and personal records', () => {
    expect(formatHoldDuration(95)).toBe('1m 35s');
    expect(
      formatPersonalRecord({
        exerciseId: 'bench',
        exerciseName: 'Bench Press',
        kind: 'weight',
        value: 135,
      }),
    ).toBe('Bench Press · 135');
    expect(
      formatPersonalRecord({
        exerciseId: 'plank',
        exerciseName: 'Plank',
        kind: 'duration',
        value: 95,
      }),
    ).toBe('Plank · 1m 35s hold');
  });
});
