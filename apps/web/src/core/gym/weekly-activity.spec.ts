import type { WorkoutColor, WorkoutSession } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { buildWeeklyActivity } from './weekly-activity';

function localDate(year: number, month: number, day: number, hour = 12): Date {
  return new Date(year, month - 1, day, hour);
}

function session(
  id: number,
  completedAt: Date | null,
  status: WorkoutSession['status'] = 'completed',
  color: WorkoutColor = 'rose',
): WorkoutSession {
  const isoTimestamp = (completedAt ?? localDate(2026, 12, 29)).toISOString();
  return {
    id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
    templateId: null,
    name: 'Push Day',
    color,
    status,
    startedAt: isoTimestamp,
    completedAt: status === 'completed' ? isoTimestamp : null,
    deletedAt: null,
    updatedAt: isoTimestamp,
    exercises: [],
  };
}

describe('buildWeeklyActivity', () => {
  it('builds a Monday-first local week and groups completed sessions by day', () => {
    const now = localDate(2026, 12, 30, 18);
    const sessions = [
      session(1, localDate(2026, 12, 27)),
      session(2, localDate(2026, 12, 28), 'completed', 'coral'),
      session(3, localDate(2026, 12, 30, 8)),
      session(4, localDate(2026, 12, 30, 17), 'completed', 'teal'),
      session(5, localDate(2026, 12, 30, 19), 'active'),
    ];

    const activity = buildWeeklyActivity(sessions, now);

    expect(activity.days.map((day) => day.dayKey)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(activity.days.find((day) => day.isToday)?.dayKey).toBe('2026-12-30');
    expect(
      activity.days.map((day) => day.sessions.map((entry) => entry.color)),
    ).toEqual([['coral'], [], ['rose', 'teal'], [], [], [], []]);
    expect(activity.totalWorkouts).toBe(3);
  });

  it('counts only sessions within the displayed week', () => {
    const now = localDate(2026, 12, 29, 9);
    const sessions = [
      session(1, localDate(2026, 12, 27)),
      session(2, localDate(2026, 12, 28)),
      session(3, localDate(2026, 12, 29)),
    ];

    const activity = buildWeeklyActivity(sessions, now);

    expect(activity.totalWorkouts).toBe(2);
  });
});
