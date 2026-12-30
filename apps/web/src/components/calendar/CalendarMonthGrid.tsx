'use client';

import type { ElementType } from 'react';
import type { WorkoutColor, WorkoutSession } from '@branz/contracts';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { styled, type CSSObject, type Theme } from '@mui/material/styles';
import Link from 'next/link';
import {
  formatMonthLabel,
  type MonthCursor,
  type MonthGridDay,
} from '../../core/gym';
import { workoutColors } from '../../lib/theme-colors';
import { formatDayWorkoutLabel } from './day-label';
import { sessionHref } from './session-href';

const DAYS_IN_WEEK = 7;
const MAX_INDICATORS = 2;
const INDICATOR_HEIGHT = 0.75;
const INDICATOR_GAP = 0.125;
const INDICATOR_BOTTOM = 1;

const WEEKDAY_LABELS = Array.from({ length: DAYS_IN_WEEK }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(
    new Date(2024, 0, 1 + index),
  ),
);

interface TileStateProps {
  readonly hasSessions: boolean;
  readonly multi: boolean;
  readonly isToday: boolean;
  readonly selected: boolean;
}

interface InteractiveTileProps extends TileStateProps {
  readonly component?: ElementType;
  readonly href?: string;
}

const TILE_STATE_PROPS = new Set<PropertyKey>([
  'hasSessions',
  'multi',
  'isToday',
  'selected',
]);

function shouldForwardTileProp(prop: PropertyKey): boolean {
  return !TILE_STATE_PROPS.has(prop);
}

const CalendarGrid = styled('div')(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(0.5),
}));

const CalendarRow = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
  gap: theme.spacing(0.5),
}));

const CalendarWeekday = styled('div')(({ theme }) => ({
  minWidth: 0,
  textAlign: 'center',
  color: theme.palette.text.secondary,
}));

const CalendarCell = styled('div')({
  display: 'flex',
  minWidth: 0,
  aspectRatio: '1 / 1',
});

function tileRootStyles({
  theme,
  hasSessions,
  multi,
  isToday,
  selected,
}: TileStateProps & { readonly theme: Theme }): CSSObject {
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const borderWidth = isToday || selected ? 2 : 1;
  const borderColor = selected
    ? secondary
    : isToday
      ? primary
      : theme.palette.divider;
  const backgroundColor = theme.palette.background.paper;
  const indicatorRows = multi ? MAX_INDICATORS : 1;
  const paddingBottom = hasSessions
    ? INDICATOR_BOTTOM +
      indicatorRows * INDICATOR_HEIGHT +
      (indicatorRows - 1) * INDICATOR_GAP
    : 0.25;

  return {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    padding: theme.spacing(0.25),
    paddingTop: theme.spacing(multi ? 0 : 0.25),
    paddingBottom: theme.spacing(paddingBottom),
    borderRadius: theme.shape.borderRadius,
    border: `${borderWidth}px solid ${borderColor}`,
    backgroundColor,
    color:
      hasSessions || isToday || selected
        ? theme.palette.text.primary
        : theme.palette.text.secondary,
    textDecoration: 'none',
    userSelect: 'none',
    transition: 'border-color 0.15s ease',
    '&.MuiButtonBase-root': {
      cursor: 'pointer',
      '&:hover': {
        borderColor: secondary,
      },
      '&.Mui-focusVisible': {
        outline: `2px solid ${secondary}`,
        outlineOffset: 2,
      },
    },
  };
}

const RestTile = styled('span', {
  shouldForwardProp: shouldForwardTileProp,
})<TileStateProps>(tileRootStyles);

const InteractiveTile = styled(ButtonBase, {
  shouldForwardProp: shouldForwardTileProp,
})<InteractiveTileProps>(tileRootStyles);

const DayNumber = styled('span', {
  shouldForwardProp: shouldForwardTileProp,
})<Pick<TileStateProps, 'hasSessions' | 'isToday'>>(
  ({ theme, hasSessions, isToday }) => ({
    fontSize: theme.typography.body1.fontSize,
    fontVariantNumeric: theme.typography.body2.fontVariantNumeric,
    fontWeight: isToday ? 800 : hasSessions ? 700 : 500,
    lineHeight: 1,
  }),
);

const Indicators = styled('span')(({ theme }) => ({
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: theme.spacing(INDICATOR_BOTTOM),
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(INDICATOR_GAP),
  pointerEvents: 'none',
}));

const Indicator = styled('span')(({ theme }) => ({
  width: theme.spacing(2.5),
  height: theme.spacing(INDICATOR_HEIGHT),
  borderRadius: theme.shape.borderRadius,
}));

export interface CalendarMonthGridProps {
  readonly cursor: MonthCursor;
  readonly grid: readonly MonthGridDay[];
  readonly sessionsByDay: ReadonlyMap<string, readonly WorkoutSession[]>;
  readonly todayKey: string;
  readonly activeDayKey: string | null;
  readonly onSelectDay: (dayKey: string) => void;
}

function DayTileContent({
  dayOfMonth,
  hasSessions,
  sessionColors,
  isToday,
}: {
  readonly dayOfMonth: number;
  readonly hasSessions: boolean;
  readonly sessionColors: readonly WorkoutColor[];
  readonly isToday: boolean;
}) {
  return (
    <>
      <DayNumber hasSessions={hasSessions} isToday={isToday}>
        {dayOfMonth}
      </DayNumber>
      {hasSessions ? (
        <Indicators aria-hidden="true">
          {sessionColors.slice(0, MAX_INDICATORS).map((color, index) => (
            <Indicator
              key={index}
              data-workout-color={color}
              style={{ backgroundColor: workoutColors[color].main }}
            />
          ))}
        </Indicators>
      ) : null}
    </>
  );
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

  return (
    <CalendarGrid
      role="grid"
      aria-label={formatMonthLabel(cursor.year, cursor.monthIndex)}
    >
      <CalendarRow role="row">
        {WEEKDAY_LABELS.map((label) => (
          <CalendarWeekday key={label} role="columnheader">
            <Typography variant="caption" component="span">
              {label}
            </Typography>
          </CalendarWeekday>
        ))}
      </CalendarRow>
      {Array.from({ length: weekCount }, (_, weekIndex) => (
        <CalendarRow key={weekIndex} role="row">
          {grid
            .slice(weekIndex * DAYS_IN_WEEK, (weekIndex + 1) * DAYS_IN_WEEK)
            .map((day, dayIndex) => {
              const cellKey =
                day.dayKey ?? `spacer-${weekIndex * DAYS_IN_WEEK + dayIndex}`;
              if (day.dayKey === null || day.dayOfMonth === null) {
                return (
                  <CalendarCell
                    key={cellKey}
                    role="gridcell"
                    aria-hidden="true"
                  />
                );
              }

              const dayKey = day.dayKey;
              const sessions = sessionsByDay.get(dayKey) ?? [];
              const hasSessions = sessions.length > 0;
              const tileState: TileStateProps = {
                hasSessions,
                multi: sessions.length > 1,
                isToday: dayKey === todayKey,
                selected: activeDayKey === dayKey,
              };
              const content = (
                <DayTileContent
                  dayOfMonth={day.dayOfMonth}
                  hasSessions={hasSessions}
                  sessionColors={sessions.map((session) => session.color)}
                  isToday={tileState.isToday}
                />
              );

              if (!hasSessions) {
                return (
                  <CalendarCell
                    key={cellKey}
                    role="gridcell"
                    aria-current={tileState.isToday ? 'date' : undefined}
                  >
                    <RestTile {...tileState}>{content}</RestTile>
                  </CalendarCell>
                );
              }

              const label = formatDayWorkoutLabel(dayKey, sessions.length);

              return (
                <CalendarCell
                  key={cellKey}
                  role="gridcell"
                  aria-current={tileState.isToday ? 'date' : undefined}
                >
                  {sessions.length === 1 ? (
                    <InteractiveTile
                      component={Link}
                      href={sessionHref(sessions[0].id)}
                      aria-label={label}
                      {...tileState}
                    >
                      {content}
                    </InteractiveTile>
                  ) : (
                    <InteractiveTile
                      type="button"
                      onClick={() => onSelectDay(dayKey)}
                      aria-label={label}
                      aria-haspopup="dialog"
                      aria-expanded={activeDayKey === dayKey}
                      {...tileState}
                    >
                      {content}
                    </InteractiveTile>
                  )}
                </CalendarCell>
              );
            })}
        </CalendarRow>
      ))}
    </CalendarGrid>
  );
}
