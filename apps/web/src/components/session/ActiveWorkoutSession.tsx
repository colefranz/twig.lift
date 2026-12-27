'use client';

import type { ExerciseRecord, WorkoutSession } from '@branz/contracts';
import { Alert, Box, Button, Stack } from '@mui/material';
import { ExerciseCombobox } from '../exercises/ExerciseCombobox';
import type { RenderPage } from '../screen/page-model';
import { CancelWorkoutDialog } from './CancelWorkoutDialog';
import { RemoveExerciseDialog } from './RemoveExerciseDialog';
import { SessionExerciseList } from './SessionExerciseList';
import { TrackingSetRow } from './TrackingSetRow';
import { TrackingTypeControl } from './TrackingTypeControl';
import {
  useActiveWorkoutSession,
  type ActiveWorkoutSessionModel,
} from './useActiveWorkoutSession';

export interface ActiveWorkoutSessionProps {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
  readonly ending: boolean;
  readonly onEndingChange: (ending: boolean) => void;
  readonly renderPage: RenderPage;
}

export function ActiveWorkoutSession({
  session,
  exercises,
  ending,
  onEndingChange,
  renderPage,
}: ActiveWorkoutSessionProps) {
  const model = useActiveWorkoutSession({
    session,
    exercises,
    ending,
    onEndingChange,
  });

  return renderPage({
    title: session.name,
    actions: <ActiveWorkoutActions model={model} />,
    content: <ActiveWorkoutSessionContent model={model} />,
    overlays: <ActiveWorkoutSessionOverlays model={model} />,
  });
}

interface ActiveWorkoutSessionPartProps {
  readonly model: ActiveWorkoutSessionModel;
}

function ActiveWorkoutActions({ model }: ActiveWorkoutSessionPartProps) {
  return (
    <>
      <Button
        variant="outlined"
        color="error"
        size="small"
        onClick={model.requestCancel}
        disabled={model.ending}
      >
        Cancel
      </Button>
      <Button
        variant="contained"
        size="small"
        onClick={model.finish}
        disabled={model.ending}
      >
        Finish
      </Button>
    </>
  );
}

function ActiveWorkoutSessionContent({ model }: ActiveWorkoutSessionPartProps) {
  const {
    session,
    ending,
    structuralDisabled,
    mergedExercises,
    selectedExerciseIds,
  } = model;

  return (
    <Stack spacing={2}>
      {model.actionError ? (
        <Alert severity="error">{model.actionError}</Alert>
      ) : null}
      <SessionExerciseList
        exercises={session.exercises}
        catalog={mergedExercises}
        expandedIds={model.expandedIds}
        onToggle={model.toggleExpanded}
        structuralDisabled={structuralDisabled}
        onMove={model.moveExercise}
        onRemove={model.requestRemoveExercise}
        renderTrackingTypeControl={({
          exercise,
          exerciseName,
          trackingType,
        }) =>
          exercise ? (
            <TrackingTypeControl
              exerciseName={exerciseName}
              value={trackingType}
              trigger="icon"
              disabled={
                ending ||
                structuralDisabled ||
                model.trackingPendingIds.has(exercise.id)
              }
              onChange={(nextTrackingType) =>
                model.changeTrackingType(exercise.id, nextTrackingType)
              }
            />
          ) : null
        }
        renderSetRow={(
          description,
          { trackingType, exerciseName },
          suggestedWeight,
        ) => (
          <TrackingSetRow
            trackingType={trackingType}
            description={description}
            exerciseName={exerciseName}
            suggestedWeight={suggestedWeight}
            inputDisabled={ending}
            actionsDisabled={structuralDisabled}
            onWeightCommit={(weight) =>
              model.commitSetField('weight', description.set.id, weight)
            }
            onRepsCommit={(reps, weightPrefill) =>
              model.commitSetValues(
                description.set.id,
                weightPrefill != null
                  ? { weight: weightPrefill, reps }
                  : { reps },
              )
            }
            onDurationCommit={(duration) =>
              model.commitSetField('duration', description.set.id, duration)
            }
            onAddDrop={() => model.addDrop(description.set.id)}
            onRemove={() => model.removeSet(description.set.id)}
          />
        )}
      />
      <Box sx={{ pt: 1 }}>
        <ExerciseCombobox
          label="Add exercise to session"
          placeholder="Add exercise to session…"
          exercises={mergedExercises}
          selectedExerciseIds={selectedExerciseIds}
          onSelectExercise={model.addExercise}
          onCreateExercise={model.createExercise}
          disabled={structuralDisabled}
        />
      </Box>
    </Stack>
  );
}

function ActiveWorkoutSessionOverlays({
  model,
}: ActiveWorkoutSessionPartProps) {
  return (
    <>
      <CancelWorkoutDialog
        open={model.cancelOpen}
        pending={model.ending}
        onClose={model.closeCancel}
        onConfirm={model.confirmCancel}
      />
      <RemoveExerciseDialog
        open={model.removeExerciseTarget !== null}
        exerciseName={model.removeExerciseTarget?.name ?? ''}
        disabled={model.structuralDisabled}
        onCancel={model.cancelRemoveExercise}
        onConfirm={model.confirmRemoveExercise}
      />
    </>
  );
}
