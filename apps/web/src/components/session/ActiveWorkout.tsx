'use client';

import type {
  ExerciseRecord,
  TrackingType,
  WorkoutSession,
} from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { GymNotFoundError, GymValidationError } from '../../core/gym/errors';
import { useFindOrCreateExercise } from '../../hooks/useGymCommands';
import { useActiveSession, useExercises } from '../../hooks/useGymQueries';
import { useSessionCommandQueue } from '../../hooks/useSessionCommandQueue';
import { useStorageState } from '../../lib/storage/storage-context';
import { ArrowBackIcon } from '../AppIcons';
import { ExerciseCombobox } from '../exercises/ExerciseCombobox';
import { ScreenToolbar } from '../ScreenToolbar';
import { CancelWorkoutDialog } from './CancelWorkoutDialog';
import { SessionExerciseCard } from './SessionExerciseCard';
import { TrackingSetRow } from './TrackingSetRow';
import { TrackingTypeControl } from './TrackingTypeControl';

function BackLink() {
  return (
    <IconButton
      component={Link}
      href="/home"
      aria-label="Back to workouts"
      size="small"
      sx={{ minWidth: 44, minHeight: 44 }}
    >
      <ArrowBackIcon fontSize="small" />
    </IconButton>
  );
}

function ActiveStateScreen({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <ScreenToolbar leading={<BackLink />} title="Active workout" />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        {children}
      </Container>
    </>
  );
}

function ActiveLoadingState() {
  return (
    <Box
      role="status"
      aria-busy
      aria-label="Loading active workout"
      sx={{ display: 'flex', justifyContent: 'center', py: 6 }}
    >
      <Typography color="text.secondary">Loading…</Typography>
    </Box>
  );
}

interface ActiveErrorStateProps {
  readonly message: string;
  readonly onRetry?: () => void;
}

function ActiveErrorState({ message, onRetry }: ActiveErrorStateProps) {
  return (
    <Stack spacing={2}>
      <Alert severity="error">{message}</Alert>
      <Stack direction="row" sx={{ gap: 1 }}>
        {onRetry ? (
          <Button variant="outlined" size="small" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        <Button component={Link} href="/home" variant="outlined" size="small">
          Back to home
        </Button>
      </Stack>
    </Stack>
  );
}

function ActiveEmptyState() {
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="subtitle1">
        No active workout.
      </Typography>
      <Typography color="text.secondary">
        Start a workout from Home to begin.
      </Typography>
      <Box>
        <Button component={Link} href="/home" variant="outlined" size="small">
          Back to home
        </Button>
      </Box>
    </Stack>
  );
}

function commandErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof GymNotFoundError) {
    switch (error.subject) {
      case 'active-session':
        return 'This workout is no longer active.';
      case 'set':
        return 'That set is no longer available.';
      case 'session-exercise':
        return 'That exercise is no longer in this workout.';
      case 'exercise':
        return 'That exercise could not be found.';
      case 'template':
        return 'That workout could not be found.';
      default:
        return fallback;
    }
  }
  if (error instanceof GymValidationError) {
    const message = error.message.trim();
    return message.length > 0 ? message : fallback;
  }
  return fallback;
}

interface ActiveWorkoutSessionProps {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
  readonly ending: boolean;
  readonly onEndingChange: (ending: boolean) => void;
}

function ActiveWorkoutSession({
  session,
  exercises,
  ending,
  onEndingChange,
}: ActiveWorkoutSessionProps) {
  const router = useRouter();
  const queue = useSessionCommandQueue();
  const findOrCreateExercise = useFindOrCreateExercise();
  const [localExercises, setLocalExercises] = useState<
    Record<string, ExerciseRecord>
  >({});
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(session.exercises[0] ? [session.exercises[0].id] : []),
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [removeExerciseTarget, setRemoveExerciseTarget] = useState<{
    readonly id: string;
    readonly name: string;
  } | null>(null);
  const removeExerciseTitleId = useId();
  const removeExerciseDescriptionId = useId();
  const [structuralPending, setStructuralPending] = useState(false);
  const [trackingPendingIds, setTrackingPendingIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const finishRequestedRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const structuralPendingRef = useRef(false);
  const endingRef = useRef(ending);
  const sessionRef = useRef(session);
  useEffect(() => {
    endingRef.current = ending;
  }, [ending]);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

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

  const selectedExerciseIds = useMemo(
    () => session.exercises.map((entry) => entry.exerciseId),
    [session.exercises],
  );

  const structuralDisabled = ending || structuralPending;

  const runCommand = (
    command: Promise<WorkoutSession>,
    fallbackMessage: string,
  ): Promise<void> => {
    setActionError(null);
    return command.then(
      () => {},
      (error: unknown) => {
        setActionError(commandErrorMessage(error, fallbackMessage));
        throw error;
      },
    );
  };

  const startStructural = () => {
    structuralPendingRef.current = true;
    setStructuralPending(true);
  };

  const endStructural = () => {
    structuralPendingRef.current = false;
    setStructuralPending(false);
  };

  const runStructural = (
    command: Promise<WorkoutSession>,
    fallbackMessage: string,
    onSuccess?: (nextSession: WorkoutSession) => void,
  ) => {
    setActionError(null);
    startStructural();
    void command
      .then((nextSession) => {
        onSuccess?.(nextSession);
      })
      .catch((error: unknown) => {
        setActionError(commandErrorMessage(error, fallbackMessage));
      })
      .finally(endStructural);
  };

  const rememberExercise = (exercise: ExerciseRecord) => {
    setLocalExercises((previous) => {
      if (previous[exercise.id] === exercise) {
        return previous;
      }
      return { ...previous, [exercise.id]: exercise };
    });
  };

  const handleToggle = (sessionExerciseId: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(sessionExerciseId)) {
        next.delete(sessionExerciseId);
      } else {
        next.add(sessionExerciseId);
      }
      return next;
    });
  };

  const handleSetWeight = (
    setId: string,
    weight: number | null,
  ): Promise<void> | void => {
    if (ending) {
      return Promise.reject(new Error('This workout is ending.'));
    }
    return runCommand(
      queue.setWeight(setId, weight),
      'Could not update this set.',
    );
  };

  const handleSetReps = (
    setId: string,
    reps: number | null,
  ): Promise<void> | void => {
    if (ending) {
      return Promise.reject(new Error('This workout is ending.'));
    }
    return runCommand(queue.setReps(setId, reps), 'Could not update this set.');
  };

  const handleSetDuration = (
    setId: string,
    duration: number | null,
  ): Promise<void> | void => {
    if (ending) {
      return Promise.reject(new Error('This workout is ending.'));
    }
    return runCommand(
      queue.setDuration(setId, duration),
      'Could not update this set.',
    );
  };

  const handleTrackingTypeChange = (
    exerciseId: string,
    trackingType: TrackingType,
  ) => {
    if (ending || trackingPendingIds.has(exerciseId)) {
      return;
    }
    setActionError(null);
    setTrackingPendingIds((previous) => new Set(previous).add(exerciseId));
    void queue
      .setTrackingType(exerciseId, trackingType)
      .then(
        (updated) => {
          rememberExercise(updated);
        },
        (error: unknown) => {
          setActionError(
            commandErrorMessage(error, 'Could not update tracking type.'),
          );
        },
      )
      .finally(() => {
        setTrackingPendingIds((previous) => {
          const next = new Set(previous);
          next.delete(exerciseId);
          return next;
        });
      });
  };

  const handleAddDrop = (parentSetId: string) => {
    if (structuralDisabled) {
      return;
    }
    runStructural(queue.addDropSet(parentSetId), 'Could not add a drop set.');
  };

  const handleRemoveSet = (setId: string) => {
    if (structuralDisabled) {
      return;
    }
    runStructural(queue.removeSet(setId), 'Could not remove this set.');
  };

  const handleRequestRemoveExercise = (
    sessionExerciseId: string,
    exerciseName: string,
  ) => {
    if (structuralDisabled) {
      return;
    }
    setActionError(null);
    setRemoveExerciseTarget({ id: sessionExerciseId, name: exerciseName });
  };

  const handleCancelRemoveExercise = () => {
    setRemoveExerciseTarget(null);
  };

  const handleConfirmRemoveExercise = () => {
    if (!removeExerciseTarget) {
      return;
    }
    if (structuralDisabled) {
      setRemoveExerciseTarget(null);
      return;
    }
    const { id } = removeExerciseTarget;
    setRemoveExerciseTarget(null);
    runStructural(queue.removeExercise(id), 'Could not remove this exercise.');
  };

  const handleAddExercise = async (exercise: ExerciseRecord) => {
    if (endingRef.current) {
      setActionError('This workout is ending.');
      return;
    }
    const existingEntry = sessionRef.current.exercises.find(
      (entry) => entry.exerciseId === exercise.id,
    );
    if (existingEntry) {
      setExpandedIds((previous) => new Set(previous).add(existingEntry.id));
      return;
    }
    if (structuralPendingRef.current) {
      setActionError('Another change is still being saved. Try again.');
      return;
    }
    setActionError(null);
    startStructural();
    try {
      const nextSession = await queue.addExercise(exercise.id);
      rememberExercise(exercise);
      const added = nextSession.exercises.find(
        (entry) => entry.exerciseId === exercise.id,
      );
      if (added) {
        setExpandedIds((previous) => new Set(previous).add(added.id));
      }
    } catch (error: unknown) {
      setActionError(
        commandErrorMessage(error, 'Could not add this exercise.'),
      );
    } finally {
      endStructural();
    }
  };

  const handleCreateExercise = async (
    name: string,
  ): Promise<ExerciseRecord> => {
    const record = await findOrCreateExercise.mutateAsync(name);
    rememberExercise(record);
    return record;
  };

  const handleFinish = () => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    finishRequestedRef.current = true;
    setActionError(null);
    onEndingChange(true);
    void (async () => {
      try {
        await queue.finish();
        router.replace('/home');
        finishRequestedRef.current = false;
        onEndingChange(false);
      } catch (error: unknown) {
        finishRequestedRef.current = false;
        onEndingChange(false);
        setActionError(
          commandErrorMessage(error, 'Could not finish this workout.'),
        );
      }
    })();
  };

  const handleRequestCancel = () => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    setActionError(null);
    setCancelOpen(true);
  };

  const handleCloseCancel = () => {
    if (cancelRequestedRef.current) {
      return;
    }
    setCancelOpen(false);
  };

  const handleConfirmCancel = () => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    cancelRequestedRef.current = true;
    setCancelOpen(false);
    setActionError(null);
    onEndingChange(true);
    void (async () => {
      try {
        await queue.cancel();
        router.replace('/home');
        cancelRequestedRef.current = false;
        onEndingChange(false);
      } catch (error: unknown) {
        cancelRequestedRef.current = false;
        onEndingChange(false);
        setActionError(
          commandErrorMessage(error, 'Could not cancel this workout.'),
        );
      }
    })();
  };

  return (
    <>
      <ScreenToolbar
        leading={<BackLink />}
        title={session.name}
        actions={
          <>
            <Button
              variant="outlined"
              color="error"
              size="small"
              onClick={handleRequestCancel}
              disabled={ending}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={handleFinish}
              disabled={ending}
            >
              Finish
            </Button>
          </>
        }
      />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        <Stack spacing={2}>
          {actionError ? <Alert severity="error">{actionError}</Alert> : null}
          {session.exercises.map((exerciseEntry) => {
            const exercise = exerciseById.get(exerciseEntry.exerciseId);
            const exerciseName = exercise?.name ?? 'Unknown exercise';
            const trackingType = exerciseEntry.trackingType;
            return (
              <SessionExerciseCard
                key={exerciseEntry.id}
                exerciseEntry={exerciseEntry}
                exerciseName={exerciseName}
                expanded={expandedIds.has(exerciseEntry.id)}
                structuralDisabled={structuralDisabled}
                onToggle={() => handleToggle(exerciseEntry.id)}
                onRemove={() =>
                  handleRequestRemoveExercise(exerciseEntry.id, exerciseName)
                }
                trackingTypeControl={
                  exercise ? (
                    <TrackingTypeControl
                      exerciseName={exerciseName}
                      value={trackingType}
                      trigger="icon"
                      disabled={
                        ending ||
                        structuralDisabled ||
                        trackingPendingIds.has(exercise.id)
                      }
                      onChange={(nextTrackingType) =>
                        handleTrackingTypeChange(exercise.id, nextTrackingType)
                      }
                    />
                  ) : null
                }
                renderSetRow={(description) => (
                  <TrackingSetRow
                    trackingType={trackingType}
                    description={description}
                    exerciseName={exerciseName}
                    inputDisabled={ending}
                    actionsDisabled={structuralDisabled}
                    onWeightCommit={(weight) =>
                      handleSetWeight(description.set.id, weight)
                    }
                    onRepsCommit={(reps) =>
                      handleSetReps(description.set.id, reps)
                    }
                    onDurationCommit={(duration) =>
                      handleSetDuration(description.set.id, duration)
                    }
                    onAddDrop={() => handleAddDrop(description.set.id)}
                    onRemove={() => handleRemoveSet(description.set.id)}
                  />
                )}
              />
            );
          })}
          <Box sx={{ pt: 1 }}>
            <ExerciseCombobox
              label="Add exercise to session"
              placeholder="Add exercise to session…"
              exercises={mergedExercises}
              selectedExerciseIds={selectedExerciseIds}
              onSelectExercise={handleAddExercise}
              onCreateExercise={handleCreateExercise}
              disabled={structuralDisabled}
            />
          </Box>
        </Stack>
      </Container>
      <CancelWorkoutDialog
        open={cancelOpen}
        pending={ending}
        onClose={handleCloseCancel}
        onConfirm={handleConfirmCancel}
      />
      <Dialog
        open={removeExerciseTarget !== null}
        onClose={handleCancelRemoveExercise}
        aria-labelledby={removeExerciseTitleId}
        aria-describedby={removeExerciseDescriptionId}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id={removeExerciseTitleId}>
          Skip/replace this today?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id={removeExerciseDescriptionId}>
            Remove {removeExerciseTarget?.name ?? ''} from this workout? Your
            saved workout stays unchanged.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={handleCancelRemoveExercise}
            disabled={structuralDisabled}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmRemoveExercise}
            disabled={structuralDisabled}
          >
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export function ActiveWorkout() {
  const storageState = useStorageState();
  const activeQuery = useActiveSession();
  const exercisesQuery = useExercises();
  const [ending, setEnding] = useState(false);

  if (storageState.status === 'loading') {
    return (
      <ActiveStateScreen>
        <ActiveLoadingState />
      </ActiveStateScreen>
    );
  }

  if (storageState.status === 'error') {
    return (
      <ActiveStateScreen>
        <ActiveErrorState
          message={storageState.message}
          onRetry={storageState.retry}
        />
      </ActiveStateScreen>
    );
  }

  const activeLoading =
    activeQuery.isPending ||
    (activeQuery.data === null && activeQuery.isFetching) ||
    exercisesQuery.isPending;
  if (activeLoading) {
    return (
      <ActiveStateScreen>
        <ActiveLoadingState />
      </ActiveStateScreen>
    );
  }

  if (activeQuery.isError || exercisesQuery.isError) {
    return (
      <ActiveStateScreen>
        <ActiveErrorState
          message="The active workout could not be loaded."
          onRetry={() => {
            void activeQuery.refetch();
            void exercisesQuery.refetch();
          }}
        />
      </ActiveStateScreen>
    );
  }

  const activeSession = activeQuery.data ?? null;
  if (!activeSession) {
    return (
      <ActiveStateScreen>
        {ending ? <ActiveLoadingState /> : <ActiveEmptyState />}
      </ActiveStateScreen>
    );
  }

  return (
    <ActiveWorkoutSession
      key={activeSession.id}
      session={activeSession}
      exercises={exercisesQuery.data ?? []}
      ending={ending}
      onEndingChange={setEnding}
    />
  );
}
