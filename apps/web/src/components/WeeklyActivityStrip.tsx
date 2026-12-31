'use client';

import { Box, Card, Stack, Typography } from '@mui/material';
import type { WeeklyActivity } from '../core/gym';
import { formatWorkoutCount } from '../lib/template-summary-format';
import {
  MAX_WORKOUT_INDICATORS,
  WorkoutColorIndicators,
  workoutIndicatorPaddingBottom,
} from './WorkoutColorIndicators';

const WEEKDAY_LETTERS = Array.from({ length: 7 }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(
    new Date(2024, 0, 1 + index),
  ),
);
const WEEKDAY_NAMES = Array.from({ length: 7 }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(
    new Date(2024, 0, 1 + index),
  ),
);

export interface WeeklyActivityStripProps {
  readonly activity: WeeklyActivity;
}

export function WeeklyActivityStrip({ activity }: WeeklyActivityStripProps) {
  const totalLabel = formatWorkoutCount(activity.totalWorkouts);

  return (
    <Card component="section" aria-label="This week" variant="outlined">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 1.5, sm: 2 }}
        sx={{
          p: 2,
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            component="span"
            sx={{ display: 'block', letterSpacing: '0.04em' }}
          >
            This week
          </Typography>
          <Typography component="p" variant="subtitle1" sx={{ mt: 0.25 }}>
            {totalLabel}
          </Typography>
        </Box>

        <Box
          component="ol"
          aria-hidden="true"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: 0.5,
            listStyle: 'none',
            m: 0,
            p: 0,
            width: { xs: '100%', sm: 252 },
            maxWidth: '100%',
            flexShrink: 0,
          }}
        >
          {activity.days.map((day, index) => {
            const hasSessions = day.sessions.length > 0;
            const indicatorRows = Math.min(
              day.sessions.length,
              MAX_WORKOUT_INDICATORS,
            );
            return (
              <Box
                component="li"
                key={day.dayKey}
                title={`${WEEKDAY_NAMES[index]}: ${formatWorkoutCount(day.sessions.length)}`}
                sx={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  aspectRatio: '1 / 1',
                  boxSizing: 'border-box',
                  p: 0.25,
                  pb: hasSessions
                    ? workoutIndicatorPaddingBottom(indicatorRows)
                    : 0.25,
                  borderRadius: (theme) => theme.shape.borderRadius,
                  borderStyle: 'solid',
                  borderWidth: day.isToday ? 2 : 1,
                  borderColor: day.isToday ? 'primary.light' : 'divider',
                  backgroundColor: 'background.paper',
                  color:
                    hasSessions || day.isToday
                      ? 'text.primary'
                      : 'text.secondary',
                  fontSize: '0.75rem',
                  fontWeight: day.isToday ? 800 : hasSessions ? 700 : 500,
                  lineHeight: 1,
                  userSelect: 'none',
                }}
              >
                {WEEKDAY_LETTERS[index]}
                {hasSessions ? (
                  <WorkoutColorIndicators
                    colors={day.sessions.map((session) => session.color)}
                  />
                ) : null}
              </Box>
            );
          })}
        </Box>
      </Stack>
    </Card>
  );
}
