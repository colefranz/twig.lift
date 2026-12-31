'use client';

import type { ExerciseRecord, WorkoutSession } from '@branz/contracts';
import { Box, Card, Chip, Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { summarizeWorkout } from '../../core/gym';
import {
  formatHoldDuration,
  formatPersonalRecord,
  formatWorkoutDuration,
  formatWorkoutVolume,
} from '../../lib/workout-summary-format';

export interface WorkoutRecapProps {
  readonly session: WorkoutSession;
  readonly history: readonly WorkoutSession[];
  readonly exercises: readonly ExerciseRecord[];
}

interface StatTile {
  readonly label: string;
  readonly value: string;
}

export function WorkoutRecap({
  session,
  history,
  exercises,
}: WorkoutRecapProps) {
  const summary = useMemo(
    () => summarizeWorkout(session, history, exercises),
    [session, history, exercises],
  );
  const stats: StatTile[] = [
    {
      label: 'Workout time',
      value: formatWorkoutDuration(summary.durationSeconds),
    },
    { label: 'Sets', value: String(summary.totalSets) },
  ];
  if (summary.totalReps > 0) {
    stats.push({ label: 'Reps', value: String(summary.totalReps) });
  }
  stats.push({ label: 'Exercises', value: String(summary.exerciseCount) });
  if (summary.timeUnderTensionSeconds > 0) {
    stats.push({
      label: 'Under tension',
      value: formatHoldDuration(summary.timeUnderTensionSeconds),
    });
  }

  return (
    <Stack component="section" aria-label="Workout summary" spacing={2}>
      {summary.totalVolume > 0 ? (
        <Card
          variant="outlined"
          sx={{
            p: 2.5,
            textAlign: 'center',
            borderColor: 'primary.light',
            backgroundColor: 'background.paper',
          }}
        >
          <Typography variant="overline" color="primary.light">
            Total lifted
          </Typography>
          <Typography
            component="p"
            sx={{
              fontSize: 'clamp(2.25rem, 12vw, 3.5rem)',
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatWorkoutVolume(summary.totalVolume)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            weight × reps
          </Typography>
        </Card>
      ) : null}

      {stats.length > 0 ? (
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1,
            m: 0,
          }}
        >
          {stats.map((stat) => (
            <Card
              key={stat.label}
              variant="outlined"
              sx={{ p: 1.75, minWidth: 0 }}
            >
              <Typography component="dt" variant="body2" color="text.secondary">
                {stat.label}
              </Typography>
              <Typography
                component="dd"
                sx={{
                  m: 0,
                  fontSize: '1.35rem',
                  fontWeight: 700,
                  lineHeight: 1.3,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {stat.value}
              </Typography>
            </Card>
          ))}
        </Box>
      ) : null}

      {summary.personalRecords.length > 0 ? (
        <Stack spacing={1}>
          <Typography variant="overline" color="warning.main">
            New bests
          </Typography>
          <Stack
            component="ul"
            direction="row"
            sx={{ flexWrap: 'wrap', gap: 1, p: 0, m: 0, listStyle: 'none' }}
          >
            {summary.personalRecords.map((record) => (
              <Box component="li" key={`${record.exerciseId}-${record.kind}`}>
                <Chip
                  label={formatPersonalRecord(record)}
                  color="warning"
                  variant="outlined"
                  size="small"
                  sx={{ fontWeight: 600 }}
                />
              </Box>
            ))}
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
