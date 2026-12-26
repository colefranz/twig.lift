'use client';

import type { WorkoutSession } from '@branz/contracts';
import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import Link from 'next/link';
import {
  formatMonthLabel,
  type MonthCursor,
  type MonthGridDay,
} from '../../core/gym';
import { formatDayWorkoutLabel } from './day-label';
import { sessionHref } from './session-href';

const DAYS_IN_WEEK = 7;

const WEEKDAY_LABELS = Array.from({ length: DAYS_IN_WEEK }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(
    new Date(2024, 0, 1 + index),
  ),
);

function calendarStyles(theme: Theme) {
  const accent = theme.palette.primary.main;
  return {
    grid: {
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing(0.5),
    },
    row: {
      display: 'grid',
      gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
      gap: theme.spacing(0.5),
    },
    weekday: {
      minWidth: 0,
      textAlign: 'center',
      color: theme.palette.text.secondary,
    },
    cell: {
      display: 'flex',
      minWidth: 0,
      minHeight: 44,
    },
    day: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing(0.25),
      width: '100%',
      minWidth: 0,
      minHeight: 44,
      p: theme.spacing(0.5),
      borderRadius: theme.shape.borderRadius,
      color: theme.palette.text.primary,
    },
    interactive: {
      transition: 'background-color 0.15s ease',
      '&:hover': { backgroundColor: alpha(accent, 0.12) },
      '&.Mui-focusVisible': {
        outline: `2px solid ${accent}`,
        outlineOffset: 2,
      },
    },
    active: { backgroundColor: alpha(accent, 0.2) },
    today: { border: `1px solid ${alpha(accent, 0.6)}` },
    dayNumber: {
      color: theme.palette.text.primary,
      lineHeight: 1,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: '50%',
      backgroundColor: accent,
    },
  };
}

export interface CalendarMonthGridProps {
  readonly cursor: MonthCursor;
  readonly grid: readonly MonthGridDay[];
  readonly sessionsByDay: ReadonlyMap<string, readonly WorkoutSession[]>;
  readonly todayKey: string;
  readonly activeDayKey: string | null;
  readonly onSelectDay: (dayKey: string) => void;
}

export function CalendarMonthGrid({
  cursor,
  grid,
  sessionsByDay,
  todayKey,
  activeDayKey,
  onSelectDay,
}: CalendarMonthGridProps) {
  const weekCount = Math.ceil(grid.length / DAYS_IN_WEEK);
  const interactiveDaySx =
    (isToday: boolean, active: boolean) => (theme: Theme) => {
      const styles = calendarStyles(theme);
      return {
        ...styles.day,
        ...styles.interactive,
        ...(isToday ? styles.today : {}),
        ...(active ? styles.active : {}),
      };
    };

  return (
    <Box
      role="grid"
      aria-label={formatMonthLabel(cursor.year, cursor.monthIndex)}
      sx={(theme) => calendarStyles(theme).grid}
    >
      <Box role="row" sx={(theme) => calendarStyles(theme).row}>
        {WEEKDAY_LABELS.map((label) => (
          <Box
            key={label}
            role="columnheader"
            sx={(theme) => calendarStyles(theme).weekday}
          >
            <Typography variant="caption" component="span">
              {label}
            </Typography>
          </Box>
        ))}
      </Box>
      {Array.from({ length: weekCount }, (_, weekIndex) => (
        <Box
          key={weekIndex}
          role="row"
          sx={(theme) => calendarStyles(theme).row}
        >
          {grid
            .slice(weekIndex * DAYS_IN_WEEK, (weekIndex + 1) * DAYS_IN_WEEK)
            .map((day, dayIndex) => {
              const cellKey =
                day.dayKey ?? `spacer-${weekIndex * DAYS_IN_WEEK + dayIndex}`;
              if (day.dayKey === null || day.dayOfMonth === null) {
                return (
                  <Box
                    key={cellKey}
                    role="gridcell"
                    aria-hidden="true"
                    sx={(theme) => calendarStyles(theme).cell}
                  />
                );
              }

              const dayKey = day.dayKey;
              const isToday = dayKey === todayKey;
              const sessions = sessionsByDay.get(dayKey) ?? [];
              const dayNumber = (
                <Typography
                  component="span"
                  variant="body2"
                  sx={(theme) => calendarStyles(theme).dayNumber}
                >
                  {day.dayOfMonth}
                </Typography>
              );
              const dot = (
                <Box
                  component="span"
                  aria-hidden="true"
                  sx={(theme) => calendarStyles(theme).dot}
                />
              );

              if (sessions.length === 0) {
                return (
                  <Box
                    key={cellKey}
                    role="gridcell"
                    aria-current={isToday ? 'date' : undefined}
                    sx={(theme) => calendarStyles(theme).cell}
                  >
                    <Box
                      component="span"
                      sx={(theme) => {
                        const styles = calendarStyles(theme);
                        return {
                          ...styles.day,
                          ...(isToday ? styles.today : {}),
                        };
                      }}
                    >
                      {dayNumber}
                    </Box>
                  </Box>
                );
              }

              const label = formatDayWorkoutLabel(dayKey, sessions.length);

              return (
                <Box
                  key={cellKey}
                  role="gridcell"
                  aria-current={isToday ? 'date' : undefined}
                  sx={(theme) => calendarStyles(theme).cell}
                >
                  {sessions.length === 1 ? (
                    <ButtonBase
                      component={Link}
                      href={sessionHref(sessions[0].id)}
                      aria-label={label}
                      sx={interactiveDaySx(isToday, false)}
                    >
                      {dayNumber}
                      {dot}
                    </ButtonBase>
                  ) : (
                    <ButtonBase
                      type="button"
                      onClick={() => onSelectDay(dayKey)}
                      aria-label={label}
                      aria-haspopup="dialog"
                      aria-expanded={activeDayKey === dayKey}
                      sx={interactiveDaySx(isToday, activeDayKey === dayKey)}
                    >
                      {dayNumber}
                      {dot}
                    </ButtonBase>
                  )}
                </Box>
              );
            })}
        </Box>
      ))}
    </Box>
  );
}
