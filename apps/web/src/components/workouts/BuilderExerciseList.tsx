'use client';

import type { ExerciseRecord, TrackingType } from '@branz/contracts';
import { Box, Stack, Typography } from '@mui/material';
import { keyframes, type Theme } from '@mui/material/styles';
import { useMemo } from 'react';
import { ExerciseActionsMenu } from '../exercises/ExerciseActionsMenu';
import { TrackingTypeControl } from '../session/TrackingTypeControl';

const rowIn = (theme: Theme) => keyframes`
  from {
    opacity: 0;
    transform: translateY(-6px);
    border-color: ${theme.palette.primary.light};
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
  readonly count: number;
  readonly onMove: (toIndex: number) => void;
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
  count,
  onMove,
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
            <Box sx={{ alignSelf: 'flex-start' }}>
              <TrackingTypeControl
                exerciseName={label}
                value={exercise.trackingType}
                disabled={pending}
                onChange={(nextTrackingType) =>
                  onTrackingTypeChange(exercise.id, nextTrackingType)
                }
              />
            </Box>
          ) : null}
        </Stack>
        <ExerciseActionsMenu
          exerciseName={label}
          index={index}
          count={count}
          onMove={onMove}
          onRemove={() => onRemove(exerciseId)}
        />
      </Stack>
    </Box>
  );
}

export interface BuilderExerciseListProps {
  readonly exercises: readonly ExerciseRecord[];
  readonly exerciseIds: readonly string[];
  readonly highlightedId: string | null;
  readonly trackingPendingIds: ReadonlySet<string>;
  readonly onMoveExercise: (exerciseId: string, toIndex: number) => void;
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
  onMoveExercise,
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
          count={exerciseIds.length}
          onMove={(toIndex) => onMoveExercise(exerciseId, toIndex)}
          onRemove={onRemove}
          onTrackingTypeChange={onTrackingTypeChange}
        />
      ))}
    </Box>
  );
}
