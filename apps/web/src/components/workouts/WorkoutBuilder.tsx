'use client';

import {
  RECORD_NAME_MAX_LENGTH,
  type ExerciseRecord,
  type TrackingType,
  type WorkoutTemplate,
} from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import {
  initialEditTemplateState,
  resolveEditTemplateState,
  type EditTemplateState,
} from '../../core/gym/edit-template-state';
import { GymNotFoundError } from '../../core/gym/errors';
import {
  addExercise,
  canSaveDraft,
  draftFromTemplate,
  duplicateTemplateName,
  emptyDraft,
  hasExercise,
  normalizeWorkoutName,
  removeExercise,
  workoutNameError,
  type WorkoutDraft,
} from '../../core/gym/template-draft';
import {
  useCreateTemplate,
  useDuplicateTemplate,
  useFindOrCreateExercise,
  useSetExerciseTrackingType,
  useUpdateTemplate,
} from '../../hooks/useGymCommands';
import { useExercises, useWorkoutTemplate } from '../../hooks/useGymQueries';
import { useStorageState } from '../../lib/storage/storage-context';
import { CloseIcon } from '../AppIcons';
import { ExerciseCombobox } from '../exercises/ExerciseCombobox';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { TrackingTypeControl } from '../session/TrackingTypeControl';
import { DuplicateWorkoutDialog } from './DuplicateWorkoutDialog';

const rowIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-6px);
    background-color: #33443a;
    border-color: rgba(107, 158, 120, 0.85);
  }
  to {
    opacity: 1;
    transform: translateY(0);
    background-color: #1c1a17;
    border-color: #2e2a24;
  }
`;

const countPulse = keyframes`
  0% { transform: scale(1); }
  40% { transform: scale(1.18); }
  100% { transform: scale(1); }
`;

export interface WorkoutBuilderProps {
  readonly templateId?: string | null;
  readonly renderPage: RenderPage;
}

export function WorkoutBuilder({
  templateId,
  renderPage,
}: WorkoutBuilderProps) {
  const storageState = useStorageState();
  const isEdit = templateId !== undefined;
  const editId = typeof templateId === 'string' ? templateId.trim() : '';

  if (storageState.status === 'loading') {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (storageState.status === 'error') {
    return renderPage({
      content: (
        <ErrorPanel
          message={storageState.message}
          onRetry={() => window.location.reload()}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (isEdit && editId.length === 0) {
    return renderPage({
      content: (
        <ErrorPanel
          severity="warning"
          message="Workout not found."
          description="This workout may have been deleted, or the link is invalid."
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (isEdit) {
    return (
      <EditWorkoutBuilder
        key={editId}
        templateId={editId}
        renderPage={renderPage}
      />
    );
  }

  return <CreateWorkoutBuilder renderPage={renderPage} />;
}

function CreateWorkoutBuilder({
  renderPage,
}: {
  readonly renderPage: RenderPage;
}) {
  const exercisesQuery = useExercises();

  if (exercisesQuery.isPending) {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (exercisesQuery.isError && exercisesQuery.data === undefined) {
    return renderPage({
      content: (
        <ErrorPanel
          message="Exercises could not be loaded."
          onRetry={() => {
            void exercisesQuery.refetch();
          }}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  return (
    <WorkoutBuilderForm
      template={null}
      exercises={exercisesQuery.data ?? []}
      renderPage={renderPage}
    />
  );
}

function EditWorkoutBuilder({
  templateId,
  renderPage,
}: {
  readonly templateId: string;
  readonly renderPage: RenderPage;
}) {
  const templateQuery = useWorkoutTemplate(templateId);
  const exercisesQuery = useExercises();
  const [editTemplateState, setEditTemplateState] = useState<EditTemplateState>(
    initialEditTemplateState,
  );
  const resolvedTemplateState = resolveEditTemplateState(editTemplateState, {
    data: templateQuery.data,
    isSuccess: templateQuery.isSuccess,
    isError: templateQuery.isError,
    isFetching: templateQuery.isFetching,
    isFetchedAfterMount: templateQuery.isFetchedAfterMount,
  });

  if (resolvedTemplateState !== editTemplateState) {
    setEditTemplateState(resolvedTemplateState);
  }

  if (resolvedTemplateState.status === 'loading') {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (resolvedTemplateState.status === 'error') {
    return renderPage({
      content: (
        <ErrorPanel
          message="Workout could not be loaded."
          onRetry={() => {
            void templateQuery.refetch();
          }}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (resolvedTemplateState.status === 'not-found') {
    return renderPage({
      content: (
        <ErrorPanel
          severity="warning"
          message="Workout not found."
          description="This workout may have been deleted, or the link is invalid."
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (exercisesQuery.isPending) {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (exercisesQuery.isError && exercisesQuery.data === undefined) {
    return renderPage({
      content: (
        <ErrorPanel
          message="Exercises could not be loaded."
          onRetry={() => {
            void exercisesQuery.refetch();
          }}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  const { template } = resolvedTemplateState;

  return (
    <WorkoutBuilderForm
      key={template.id}
      template={template}
      exercises={exercisesQuery.data ?? []}
      renderPage={renderPage}
    />
  );
}

interface WorkoutBuilderFormProps {
  readonly template: WorkoutTemplate | null;
  readonly exercises: readonly ExerciseRecord[];
  readonly renderPage: RenderPage;
}

interface BuilderAnnouncement {
  readonly id: number;
  readonly message: string;
}

function WorkoutBuilderForm({
  template,
  exercises,
  renderPage,
}: WorkoutBuilderFormProps) {
  const router = useRouter();
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const duplicateTemplate = useDuplicateTemplate();
  const findOrCreateExercise = useFindOrCreateExercise();
  const setExerciseTrackingType = useSetExerciseTrackingType();
  const [draft, setDraft] = useState<WorkoutDraft>(() =>
    template ? draftFromTemplate(template) : emptyDraft(),
  );
  const [localExercises, setLocalExercises] = useState<
    Record<string, ExerciseRecord>
  >({});
  const [trackingPendingIds, setTrackingPendingIds] = useState<
    ReadonlySet<string>
  >(new Set());
  const [announcement, setAnnouncement] = useState<BuilderAnnouncement | null>(
    null,
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const mergedExercises = useMemo(() => {
    const extras = Object.values(localExercises);
    if (extras.length === 0) {
      return exercises;
    }
    const known = new Set(exercises.map((exercise) => exercise.id));
    return [
      ...exercises,
      ...extras.filter((exercise) => !known.has(exercise.id)),
    ];
  }, [exercises, localExercises]);

  const exerciseById = useMemo(
    () =>
      new Map(
        mergedExercises.map((exercise) => [exercise.id, exercise] as const),
      ),
    [mergedExercises],
  );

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

  const handleRemoveExercise = (exerciseId: string) => {
    setAnnouncement(null);
    setDraft((previous) => removeExercise(previous, exerciseId));
  };

  const handleSelectExercise = (exercise: ExerciseRecord) => {
    if (hasExercise(draft, exercise.id)) {
      return;
    }
    setLocalExercises((previous) => {
      if (previous[exercise.id]) {
        return previous;
      }
      return { ...previous, [exercise.id]: exercise };
    });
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

  const handleTrackingTypeChange = (
    exerciseId: string,
    trackingType: TrackingType,
  ) => {
    if (trackingPendingIds.has(exerciseId)) {
      return;
    }
    setSaveError(null);
    setTrackingPendingIds((previous) => new Set(previous).add(exerciseId));
    setExerciseTrackingType.mutate(
      { exerciseId, trackingType },
      {
        onError: () => setSaveError('Could not update tracking type.'),
        onSettled: () => {
          setTrackingPendingIds((previous) => {
            const next = new Set(previous);
            next.delete(exerciseId);
            return next;
          });
        },
      },
    );
  };

  const handleSave = () => {
    if (!canSave || actionPending) {
      return;
    }
    const input = {
      name: normalizeWorkoutName(draft.name),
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

  const toolbarActions = template ? (
    <>
      <Button
        variant="contained"
        size="small"
        onClick={handleSave}
        disabled={!canSave || actionPending}
      >
        Save
      </Button>
      <Button
        variant="outlined"
        size="small"
        onClick={handleOpenDuplicate}
        disabled={!canSave || actionPending}
      >
        Save as duplicate
      </Button>
    </>
  ) : (
    <Button
      variant="contained"
      size="small"
      onClick={handleSave}
      disabled={!canSave || actionPending}
    >
      Create
    </Button>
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
        <Stack spacing={1.5}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Typography component="h2" variant="subtitle1">
              Exercises
            </Typography>
            <Box
              key={pulseKey}
              sx={{
                display: 'inline-flex',
                animation:
                  pulseKey > 0 ? `${countPulse} 360ms ease-out` : 'none',
                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'none',
                },
              }}
            >
              <Chip
                label={draft.exerciseIds.length}
                size="small"
                color="primary"
                variant="outlined"
              />
            </Box>
          </Stack>
          {draft.exerciseIds.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Add at least one exercise to save this workout.
            </Typography>
          ) : (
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
              {draft.exerciseIds.map((exerciseId, index) => {
                const exercise = exerciseById.get(exerciseId);
                const label = exercise?.name ?? 'Unknown exercise';
                const highlighted = highlightedId === exerciseId;
                return (
                  <Box component="li" key={exerciseId}>
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        gap: 1.5,
                        px: 1.5,
                        py: 1,
                        borderRadius: '16px',
                        border: 1,
                        borderColor: 'divider',
                        backgroundColor: 'background.paper',
                        animation: highlighted
                          ? `${rowIn} 600ms ease-out`
                          : 'none',
                        '@media (prefers-reduced-motion: reduce)': {
                          animation: 'none',
                        },
                      }}
                    >
                      <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="body1">
                          {index + 1}. {label}
                        </Typography>
                        {exercise ? (
                          <Stack
                            direction="row"
                            sx={{ alignItems: 'center', gap: 0.5 }}
                          >
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Tracking
                            </Typography>
                            <TrackingTypeControl
                              exerciseName={label}
                              value={exercise.trackingType}
                              disabled={trackingPendingIds.has(exercise.id)}
                              onChange={(nextTrackingType) =>
                                handleTrackingTypeChange(
                                  exercise.id,
                                  nextTrackingType,
                                )
                              }
                            />
                          </Stack>
                        ) : null}
                      </Stack>
                      <IconButton
                        size="small"
                        aria-label={`Remove ${label}`}
                        onClick={() => handleRemoveExercise(exerciseId)}
                        sx={{ minWidth: 44, minHeight: 44 }}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
          <Box>
            <ExerciseCombobox
              label="Add Exercise"
              exercises={mergedExercises}
              selectedExerciseIds={draft.exerciseIds}
              onSelectExercise={handleSelectExercise}
              onCreateExercise={handleCreateExercise}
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
