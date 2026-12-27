'use client';

import type { ExerciseRecord, TrackingType } from '@branz/contracts';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { keyframes, type Theme } from '@mui/material/styles';
import { useMemo } from 'react';
import { CloseIcon } from '../AppIcons';
import { TrackingTypeControl } from '../session/TrackingTypeControl';

const rowIn = (theme: Theme) => keyframes`
  from {
    opacity: 0;
    transform: translateY(-6px);
    border-color: ${theme.palette.primary.main};
  }
  to {
    opacity: 1;
    transform: translateY(0);
    border-color: ${theme.palette.divider};
  }
`;

interface BuilderExerciseRowProps {
  readonly exerciseId: string;
  readonly index: number;
  readonly exercise: ExerciseRecord | undefined;
  readonly highlighted: boolean;
  readonly pending: boolean;
  readonly onRemove: (exerciseId: string) => void;
  readonly onTrackingTypeChange: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => void;
}

function BuilderExerciseRow({
  exerciseId,
  index,
  exercise,
  highlighted,
  pending,
  onRemove,
  onTrackingTypeChange,
}: BuilderExerciseRowProps) {
  const label = exercise?.name ?? 'Unknown exercise';

  return (
    <Box component="li">
      <Stack
        direction="row"
        sx={(theme) => ({
          alignItems: 'center',
          gap: 1.5,
          px: 1.5,
          py: 1,
          borderRadius: '16px',
          border: 1,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          animation: highlighted ? `${rowIn(theme)} 600ms ease-out` : 'none',
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
          },
        })}
      >
        <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body1">
            {index + 1}. {label}
          </Typography>
          {exercise ? (
            <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
              <Typography variant="caption" color="text.secondary">
                Tracking
              </Typography>
              <TrackingTypeControl
                exerciseName={label}
                value={exercise.trackingType}
                disabled={pending}
                onChange={(nextTrackingType) =>
                  onTrackingTypeChange(exercise.id, nextTrackingType)
                }
              />
            </Stack>
          ) : null}
        </Stack>
        <IconButton
          size="small"
          aria-label={`Remove ${label}`}
          onClick={() => onRemove(exerciseId)}
          sx={{ minWidth: 44, minHeight: 44 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
    </Box>
  );
}

export interface BuilderExerciseListProps {
  readonly exercises: readonly ExerciseRecord[];
  readonly exerciseIds: readonly string[];
  readonly highlightedId: string | null;
  readonly trackingPendingIds: ReadonlySet<string>;
  readonly onRemove: (exerciseId: string) => void;
  readonly onTrackingTypeChange: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => void;
}

export function BuilderExerciseList({
  exercises,
  exerciseIds,
  highlightedId,
  trackingPendingIds,
  onRemove,
  onTrackingTypeChange,
}: BuilderExerciseListProps) {
  const exerciseById = useMemo(
    () =>
      new Map(exercises.map((exercise) => [exercise.id, exercise] as const)),
    [exercises],
  );

  if (exerciseIds.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        Add at least one exercise to save this workout.
      </Typography>
    );
  }

  return (
    <Box
      component="ol"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      {exerciseIds.map((exerciseId, index) => (
        <BuilderExerciseRow
          key={exerciseId}
          exerciseId={exerciseId}
          index={index}
          exercise={exerciseById.get(exerciseId)}
          highlighted={highlightedId === exerciseId}
          pending={trackingPendingIds.has(exerciseId)}
          onRemove={onRemove}
          onTrackingTypeChange={onTrackingTypeChange}
        />
      ))}
    </Box>
  );
}
