import type { WorkoutSession } from '@branz/contracts';
import { dayKeyFromDate, groupSessionsByDay } from './session-calendar';

const DAYS_IN_WEEK = 7;
const NO_SESSIONS: readonly WorkoutSession[] = [];

export interface WeeklyActivityDay {
  readonly dayKey: string;
  readonly sessions: readonly WorkoutSession[];
  readonly isToday: boolean;
}

export interface WeeklyActivity {
  readonly days: readonly WeeklyActivityDay[];
  readonly totalWorkouts: number;
}

function shiftLocalDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

function startOfLocalWeek(date: Date): Date {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return shiftLocalDays(date, -daysSinceMonday);
}

export function buildWeeklyActivity(
  sessions: readonly WorkoutSession[],
  now: Date,
): WeeklyActivity {
  const completedSessions = sessions.filter(
    (session) => session.status === 'completed',
  );
  const sessionsByDay = groupSessionsByDay(completedSessions);

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = dayKeyFromDate(today);
  const weekStart = startOfLocalWeek(today);
  const days: WeeklyActivityDay[] = [];
  let totalWorkouts = 0;

  for (let index = 0; index < DAYS_IN_WEEK; index += 1) {
    const dayKey = dayKeyFromDate(shiftLocalDays(weekStart, index));
    const daySessions = sessionsByDay.get(dayKey) ?? NO_SESSIONS;
    totalWorkouts += daySessions.length;
    days.push({
      dayKey,
      sessions: daySessions,
      isToday: dayKey === todayKey,
    });
  }

  return { days, totalWorkouts };
}
