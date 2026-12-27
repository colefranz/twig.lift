'use client';

import type { ExerciseRecord, TrackingType } from '@branz/contracts';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { ExerciseCombobox } from '../exercises/ExerciseCombobox';
import { BuilderExerciseList } from './BuilderExerciseList';

const countPulse = keyframes`
  0% { transform: scale(1); }
  40% { transform: scale(1.18); }
  100% { transform: scale(1); }
`;

export interface BuilderAnnouncement {
  readonly id: number;
  readonly message: string;
}

export interface BuilderExerciseSectionProps {
  readonly exercises: readonly ExerciseRecord[];
  readonly exerciseIds: readonly string[];
  readonly highlightedId: string | null;
  readonly pulseKey: number;
  readonly announcement: BuilderAnnouncement | null;
  readonly trackingPendingIds: ReadonlySet<string>;
  readonly onSelectExercise: (exercise: ExerciseRecord) => void;
  readonly onCreateExercise: (name: string) => Promise<ExerciseRecord>;
  readonly onMoveExercise: (exerciseId: string, toIndex: number) => void;
  readonly onRemoveExercise: (exerciseId: string) => void;
  readonly onTrackingTypeChange: (
    exerciseId: string,
    trackingType: TrackingType,
  ) => void;
}

export function BuilderExerciseSection({
  exercises,
  exerciseIds,
  highlightedId,
  pulseKey,
  announcement,
  trackingPendingIds,
  onSelectExercise,
  onCreateExercise,
  onMoveExercise,
  onRemoveExercise,
  onTrackingTypeChange,
}: BuilderExerciseSectionProps) {
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <Typography component="h2" variant="subtitle1">
          Exercises
        </Typography>
        <Box
          key={pulseKey}
          sx={{
            display: 'inline-flex',
            animation: pulseKey > 0 ? `${countPulse} 360ms ease-out` : 'none',
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          }}
        >
          <Chip label={exerciseIds.length} size="small" variant="outlined" />
        </Box>
      </Stack>
      <BuilderExerciseList
        exercises={exercises}
        exerciseIds={exerciseIds}
        highlightedId={highlightedId}
        trackingPendingIds={trackingPendingIds}
        onMoveExercise={onMoveExercise}
        onRemove={onRemoveExercise}
        onTrackingTypeChange={onTrackingTypeChange}
      />
      <Box>
        <ExerciseCombobox
          label="Add Exercise"
          exercises={exercises}
          selectedExerciseIds={exerciseIds}
          onSelectExercise={onSelectExercise}
          onCreateExercise={onCreateExercise}
        />
        <Box
          role="status"
          aria-live="polite"
          aria-atomic="true"
          sx={{
            minHeight: 20,
            mt: 0.5,
            typography: 'body2',
            color: 'text.secondary',
          }}
        >
          {announcement ? (
            <span key={announcement.id}>{announcement.message}</span>
          ) : null}
        </Box>
      </Box>
    </Stack>
  );
}
