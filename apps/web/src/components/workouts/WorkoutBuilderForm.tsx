'use client';

import {
  RECORD_NAME_MAX_LENGTH,
  type ExerciseRecord,
  type WorkoutColor,
  type WorkoutTemplate,
} from '@branz/contracts';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { GymNotFoundError } from '../../core/gym/errors';
import {
  addExercise,
  canSaveDraft,
  draftFromTemplate,
  duplicateTemplateName,
  emptyDraft,
  hasExercise,
  moveExercise,
  normalizeWorkoutName,
  removeExercise,
  workoutNameError,
  type WorkoutDraft,
} from '../../core/gym/template-draft';
import { useExerciseCatalog } from '../../hooks/useExerciseCatalog';
import {
  useCreateTemplate,
  useDuplicateTemplate,
  useFindOrCreateExercise,
  useSetExerciseTrackingType,
  useUpdateTemplate,
} from '../../hooks/useGymCommands';
import { useTrackingTypeChange } from '../../hooks/useTrackingTypeChange';
import type { RenderPage } from '../screen/page-model';
import {
  BuilderExerciseSection,
  type BuilderAnnouncement,
} from './BuilderExerciseSection';
import { DuplicateWorkoutDialog } from './DuplicateWorkoutDialog';
import { WorkoutColorPicker } from './WorkoutColorPicker';

interface WorkoutBuilderFormProps {
  readonly template: WorkoutTemplate | null;
  readonly initialDraft?: Omit<WorkoutDraft, 'color'>;
  readonly suggestedColor: WorkoutColor;
  readonly exercises: readonly ExerciseRecord[];
  readonly renderPage: RenderPage;
}

export function WorkoutBuilderForm({
  template,
  initialDraft,
  suggestedColor,
  exercises,
  renderPage,
}: WorkoutBuilderFormProps) {
  const router = useRouter();
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const duplicateTemplate = useDuplicateTemplate();
  const findOrCreateExercise = useFindOrCreateExercise();
  const setExerciseTrackingType = useSetExerciseTrackingType();
  const { mergedExercises, rememberExercise } = useExerciseCatalog(exercises);
  const [draft, setDraft] = useState<WorkoutDraft>(() =>
    initialFormDraft(template, initialDraft, suggestedColor),
  );
  const [announcement, setAnnouncement] = useState<BuilderAnnouncement | null>(
    null,
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const { trackingPendingIds, changeTrackingType } = useTrackingTypeChange({
    blocked: false,
    apply: (exerciseId, trackingType) =>
      setExerciseTrackingType.mutateAsync({ exerciseId, trackingType }),
    onStart: () => setSaveError(null),
    onError: () => setSaveError('Could not update tracking type.'),
  });

  const canSave = canSaveDraft(draft);
  const duplicatePending = duplicateTemplate.isPending;
  const actionPending =
    createTemplate.isPending ||
    updateTemplate.isPending ||
    duplicatePending ||
    findOrCreateExercise.isPending;
  const nameErrorText =
    draft.name.length > 0 ? workoutNameError(draft.name) : null;
  const nameError = nameErrorText !== null;
  const nameHelperText = nameErrorText ?? undefined;

  const handleNameChange = (value: string) => {
    setSaveError(null);
    setDraft((previous) => ({ ...previous, name: value }));
  };

  const handleColorChange = (color: WorkoutColor) => {
    setSaveError(null);
    setDraft((previous) => ({ ...previous, color }));
  };

  const handleMoveExercise = (exerciseId: string, toIndex: number) => {
    const fromIndex = draft.exerciseIds.indexOf(exerciseId);
    if (fromIndex === -1 || fromIndex === toIndex) {
      return;
    }
    const name =
      mergedExercises.find((exercise) => exercise.id === exerciseId)?.name ??
      'Exercise';
    setDraft((previous) => moveExercise(previous, exerciseId, toIndex));
    setAnnouncement((previous) => ({
      id: (previous?.id ?? 0) + 1,
      message: `Moved ${name} to position ${toIndex + 1}`,
    }));
  };

  const handleRemoveExercise = (exerciseId: string) => {
    setAnnouncement(null);
    setDraft((previous) => removeExercise(previous, exerciseId));
  };

  const handleSelectExercise = (exercise: ExerciseRecord) => {
    if (hasExercise(draft, exercise.id)) {
      return;
    }
    rememberExercise(exercise);
    setDraft((previous) => addExercise(previous, exercise.id));
    setHighlightedId(exercise.id);
    setPulseKey((previous) => previous + 1);
    setAnnouncement((previous) => ({
      id: (previous?.id ?? 0) + 1,
      message: `Added ${exercise.name}`,
    }));
  };

  const handleCreateExercise = async (name: string) => {
    return findOrCreateExercise.mutateAsync(name);
  };

  const handleSave = () => {
    if (!canSave || actionPending) {
      return;
    }
    const input = {
      name: normalizeWorkoutName(draft.name),
      color: draft.color,
      exerciseIds: [...draft.exerciseIds],
    };
    setSaveError(null);
    if (template) {
      updateTemplate.mutate(
        { id: template.id, input },
        {
          onSuccess: () => {
            router.push('/home');
          },
          onError: (error) => {
            setSaveError(
              error instanceof GymNotFoundError
                ? 'This workout was deleted and can no longer be saved.'
                : 'Could not save this workout.',
            );
          },
        },
      );
      return;
    }
    createTemplate.mutate(input, {
      onSuccess: () => {
        router.push('/home');
      },
      onError: () => {
        setSaveError('Could not create this workout.');
      },
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSave();
  };

  const handleOpenDuplicate = () => {
    if (!template || !canSave || actionPending) {
      return;
    }
    setDuplicateError(null);
    setDuplicateOpen(true);
  };

  const handleCancelDuplicate = () => {
    if (actionPending) {
      return;
    }
    setDuplicateOpen(false);
    setDuplicateError(null);
  };

  const handleConfirmDuplicate = (name: string) => {
    if (!template || actionPending) {
      return;
    }
    setDuplicateError(null);
    duplicateTemplate.mutate(
      {
        id: template.id,
        options: {
          name: normalizeWorkoutName(name),
          exerciseIds: [...draft.exerciseIds],
        },
      },
      {
        onSuccess: () => {
          setDuplicateOpen(false);
          router.push('/home');
        },
        onError: (error) => {
          setDuplicateError(
            error instanceof GymNotFoundError
              ? 'This workout was deleted and can no longer be duplicated.'
              : 'Could not save a duplicate.',
          );
        },
      },
    );
  };

  const toolbarActions = (
    <>
      <Button
        variant="contained"
        size="small"
        onClick={handleSave}
        disabled={!canSave || actionPending}
      >
        {template ? 'Save' : 'Create'}
      </Button>
      {template ? (
        <Button
          variant="outlined"
          color="secondary"
          size="small"
          onClick={handleOpenDuplicate}
          disabled={!canSave || actionPending}
        >
          Save as duplicate
        </Button>
      ) : null}
    </>
  );

  return renderPage({
    actions: toolbarActions,
    content: (
      <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
        <TextField
          fullWidth
          required
          label="Workout Name"
          value={draft.name}
          onChange={(event) => handleNameChange(event.target.value)}
          error={nameError}
          helperText={nameHelperText}
          slotProps={{ htmlInput: { maxLength: RECORD_NAME_MAX_LENGTH } }}
        />
        <WorkoutColorPicker value={draft.color} onChange={handleColorChange} />
        <BuilderExerciseSection
          exercises={mergedExercises}
          exerciseIds={draft.exerciseIds}
          highlightedId={highlightedId}
          pulseKey={pulseKey}
          announcement={announcement}
          trackingPendingIds={trackingPendingIds}
          onSelectExercise={handleSelectExercise}
          onCreateExercise={handleCreateExercise}
          onMoveExercise={handleMoveExercise}
          onRemoveExercise={handleRemoveExercise}
          onTrackingTypeChange={changeTrackingType}
        />
        {saveError ? <Alert severity="error">{saveError}</Alert> : null}
      </Stack>
    ),
    overlays:
      duplicateOpen && template ? (
        <DuplicateWorkoutDialog
          initialName={duplicateTemplateName(draft.name)}
          pending={actionPending}
          error={duplicateError}
          onCancel={handleCancelDuplicate}
          onDuplicate={handleConfirmDuplicate}
        />
      ) : null,
  });
}

function initialFormDraft(
  template: WorkoutTemplate | null,
  initialDraft: Omit<WorkoutDraft, 'color'> | undefined,
  suggestedColor: WorkoutColor,
): WorkoutDraft {
  if (template) {
    return draftFromTemplate(template);
  }
  if (initialDraft) {
    return {
      name: initialDraft.name,
      color: suggestedColor,
      exerciseIds: [...initialDraft.exerciseIds],
    };
  }
  return emptyDraft(suggestedColor);
}
