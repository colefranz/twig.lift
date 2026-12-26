import type { WorkoutSession } from '@branz/contracts';

const DAYS_IN_WEEK = 7;
const WEEKS_IN_GRID = 6;
const MONTHS_IN_YEAR = 12;

export interface MonthCursor {
  readonly year: number;
  readonly monthIndex: number;
}

export interface MonthGridDay {
  readonly dayKey: string | null;
  readonly dayOfMonth: number | null;
  readonly inMonth: boolean;
}

export function sessionTimestamp(session: WorkoutSession): string {
  return session.completedAt ?? session.startedAt;
}

export function dayKeyFromDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sessionDayKey(session: WorkoutSession): string {
  return dayKeyFromDate(new Date(sessionTimestamp(session)));
}

export function groupSessionsByDay(
  sessions: readonly WorkoutSession[],
): ReadonlyMap<string, readonly WorkoutSession[]> {
  const byDay = new Map<string, WorkoutSession[]>();
  for (const session of sessions) {
    const key = sessionDayKey(session);
    const existing = byDay.get(key);
    if (existing) {
      existing.push(session);
    } else {
      byDay.set(key, [session]);
    }
  }
  return byDay;
}

export function shiftMonth(
  { year, monthIndex }: MonthCursor,
  delta: number,
): MonthCursor {
  const absoluteMonth = year * MONTHS_IN_YEAR + monthIndex + delta;
  return {
    year: Math.floor(absoluteMonth / MONTHS_IN_YEAR),
    monthIndex:
      ((absoluteMonth % MONTHS_IN_YEAR) + MONTHS_IN_YEAR) % MONTHS_IN_YEAR,
  };
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
): MonthGridDay[] {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const leadingEmpty = (firstWeekday + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const grid: MonthGridDay[] = [];
  for (let index = 0; index < WEEKS_IN_GRID * DAYS_IN_WEEK; index += 1) {
    const dayOfMonth = index - leadingEmpty + 1;
    if (dayOfMonth < 1 || dayOfMonth > daysInMonth) {
      grid.push({ dayKey: null, dayOfMonth: null, inMonth: false });
      continue;
    }
    grid.push({
      dayKey: dayKeyFromDate(new Date(year, monthIndex, dayOfMonth)),
      dayOfMonth,
      inMonth: true,
    });
  }
  return grid;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}
