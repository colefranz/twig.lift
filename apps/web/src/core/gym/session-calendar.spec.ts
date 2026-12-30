import type { WorkoutSession } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  dayKeyFromDate,
  formatMonthLabel,
  groupSessionsByDay,
  sessionDayKey,
  sessionTimestamp,
  shiftMonth,
} from './session-calendar';

function session(
  id: string,
  startedAt: Date,
  completedAt: Date | null = null,
): WorkoutSession {
  return {
    id,
    templateId: null,
    name: 'Push',
    color: 'rose',
    status: completedAt ? 'completed' : 'active',
    startedAt: startedAt.toISOString(),
    completedAt: completedAt?.toISOString() ?? null,
    deletedAt: null,
    updatedAt: (completedAt ?? startedAt).toISOString(),
    exercises: [],
  };
}

describe('dayKeyFromDate', () => {
  it('zero-pads month and day', () => {
    expect(dayKeyFromDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dayKeyFromDate(new Date(2026, 10, 20))).toBe('2026-11-20');
  });

  it('keeps a late-evening local date on its local day', () => {
    expect(dayKeyFromDate(new Date(2026, 0, 15, 23, 30))).toBe('2026-01-15');
  });
});

describe('sessionTimestamp', () => {
  it('prefers completedAt and falls back to startedAt', () => {
    const started = new Date(2026, 2, 10, 9);
    const completed = new Date(2026, 2, 10, 10);

    expect(sessionTimestamp(session('done', started, completed))).toBe(
      completed.toISOString(),
    );
    expect(sessionTimestamp(session('open', started))).toBe(
      started.toISOString(),
    );
  });
});

describe('sessionDayKey', () => {
  it('derives the local day from completedAt or startedAt', () => {
    const completed = session(
      'done',
      new Date(2026, 2, 10, 23),
      new Date(2026, 2, 11, 0, 30),
    );
    const open = session('open', new Date(2026, 2, 12, 23, 45));

    expect(sessionDayKey(completed)).toBe('2026-03-11');
    expect(sessionDayKey(open)).toBe('2026-03-12');
  });
});

describe('groupSessionsByDay', () => {
  it('groups sessions by local day and preserves input order', () => {
    const first = session(
      'a',
      new Date(2026, 3, 1, 8),
      new Date(2026, 3, 1, 9),
    );
    const second = session(
      'b',
      new Date(2026, 3, 1, 18),
      new Date(2026, 3, 1, 19),
    );
    const other = session('c', new Date(2026, 3, 2, 7));

    const grouped = groupSessionsByDay([first, other, second]);

    expect([...grouped.keys()]).toEqual(['2026-04-01', '2026-04-02']);
    expect(grouped.get('2026-04-01')?.map((entry) => entry.id)).toEqual([
      'a',
      'b',
    ]);
    expect(grouped.get('2026-04-02')?.map((entry) => entry.id)).toEqual(['c']);
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries in both directions', () => {
    expect(shiftMonth({ year: 2026, monthIndex: 0 }, -1)).toEqual({
      year: 2025,
      monthIndex: 11,
    });
    expect(shiftMonth({ year: 2026, monthIndex: 11 }, 1)).toEqual({
      year: 2027,
      monthIndex: 0,
    });
    expect(shiftMonth({ year: 2026, monthIndex: 1 }, 14)).toEqual({
      year: 2027,
      monthIndex: 3,
    });
  });
});

describe('buildMonthGrid', () => {
  it('lays out a leap February on Monday-first weeks', () => {
    const grid = buildMonthGrid(2028, 1);

    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual({ dayKey: null, dayOfMonth: null, inMonth: false });
    expect(grid[1]).toEqual({
      dayKey: '2028-02-01',
      dayOfMonth: 1,
      inMonth: true,
    });
    expect(grid[29]).toEqual({
      dayKey: '2028-02-29',
      dayOfMonth: 29,
      inMonth: true,
    });
    expect(grid[30]).toEqual({
      dayKey: null,
      dayOfMonth: null,
      inMonth: false,
    });
    expect(grid.filter((cell) => cell.inMonth)).toHaveLength(29);
  });

  it('spans six weeks for a month that starts on Sunday', () => {
    const grid = buildMonthGrid(2026, 2);

    expect(grid).toHaveLength(42);
    expect(grid.slice(0, 6).every((cell) => !cell.inMonth)).toBe(true);
    expect(grid[6]).toEqual({
      dayKey: '2026-03-01',
      dayOfMonth: 1,
      inMonth: true,
    });
    expect(grid[36]).toEqual({
      dayKey: '2026-03-31',
      dayOfMonth: 31,
      inMonth: true,
    });
    expect(grid[37]).toEqual({
      dayKey: null,
      dayOfMonth: null,
      inMonth: false,
    });
    expect(grid.filter((cell) => cell.inMonth)).toHaveLength(31);
  });
});

describe('formatMonthLabel', () => {
  it('matches Intl month and year formatting', () => {
    const expected = new Intl.DateTimeFormat(undefined, {
      month: 'long',
      year: 'numeric',
    }).format(new Date(2026, 2, 1));

    expect(formatMonthLabel(2026, 2)).toBe(expected);
  });
});
