'use client';

import {
  isSessionSetFilled,
  type ExerciseRecord,
  type WorkoutSession,
} from '@branz/contracts';
import { Alert, IconButton, Stack, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useDeleteCompletedSession } from '../../hooks/useGymCommands';
import { useCompletedSessions, useExercises } from '../../hooks/useGymQueries';
import { commandErrorMessage } from '../../lib/command-error-message';
import { formatSessionDate } from '../../lib/format-date';
import { useStorageState } from '../../lib/storage/storage-context';
import { DeleteIcon } from '../AppIcons';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { SessionExerciseList } from '../session/SessionExerciseList';
import { TrackingSetRow } from '../session/TrackingSetRow';
import { useExpandedExerciseIds } from '../session/useExpandedExerciseIds';
import { DeleteSessionDialog } from './DeleteSessionDialog';

interface SessionDetailProps {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
  readonly renderPage: RenderPage;
}

function SessionDetail({ session, exercises, renderPage }: SessionDetailProps) {
  const router = useRouter();
  const deleteCompletedSession = useDeleteCompletedSession();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const visibleExercises = session.exercises.filter((exercise) =>
    exercise.sets.some((set) => isSessionSetFilled(set, exercise.trackingType)),
  );
  const { expandedIds, toggle } = useExpandedExerciseIds(
    visibleExercises.map((exercise) => exercise.id),
  );

  const requestDelete = () => {
    setActionError(null);
    setConfirmOpen(true);
  };

  const cancelDelete = () => {
    if (!deleteCompletedSession.isPending) {
      setConfirmOpen(false);
    }
  };

  const confirmDelete = () => {
    setActionError(null);
    deleteCompletedSession.mutate(session.id, {
      onSuccess: () => {
        setConfirmOpen(false);
        router.replace('/calendar');
      },
      onError: (error) => {
        setConfirmOpen(false);
        setActionError(
          commandErrorMessage(error, 'Could not delete this workout.'),
        );
      },
    });
  };

  return renderPage({
    title: session.name,
    actions: (
      <IconButton
        aria-label="Delete session"
        color="error"
        disabled={deleteCompletedSession.isPending}
        onClick={requestDelete}
        sx={{ minWidth: 44, minHeight: 44 }}
      >
        <DeleteIcon fontSize="small" />
      </IconButton>
    ),
    content: (
      <Stack spacing={2}>
        {actionError ? <Alert severity="error">{actionError}</Alert> : null}
        <Typography variant="body2" color="text.secondary">
          {formatSessionDate(session.completedAt ?? session.startedAt)}
        </Typography>
        <SessionExerciseList
          exercises={visibleExercises}
          catalog={exercises}
          expandedIds={expandedIds}
          onToggle={toggle}
          structuralDisabled
          renderSetRow={(description, context) => (
            <TrackingSetRow
              trackingType={context.trackingType}
              description={description}
              exerciseName={context.exerciseName}
              inputDisabled
              actionsDisabled
            />
          )}
        />
      </Stack>
    ),
    overlays: (
      <DeleteSessionDialog
        open={confirmOpen}
        pending={deleteCompletedSession.isPending}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    ),
  });
}

function renderStatus(renderPage: RenderPage, content: ReactNode): ReactNode {
  return renderPage({ title: 'Workout', content });
}

export interface CompletedSessionViewProps {
  readonly sessionId: string;
  readonly renderPage: RenderPage;
}

export function CompletedSessionView({
  sessionId,
  renderPage,
}: CompletedSessionViewProps) {
  const storageState = useStorageState();
  const sessionsQuery = useCompletedSessions();
  const exercisesQuery = useExercises();

  if (storageState.status === 'loading') {
    return renderStatus(renderPage, <LoadingState label="Loading workout" />);
  }

  if (storageState.status === 'error') {
    return renderStatus(
      renderPage,
      <ErrorPanel message={storageState.message} />,
    );
  }

  if (sessionsQuery.isPending || exercisesQuery.isPending) {
    return renderStatus(renderPage, <LoadingState label="Loading workout" />);
  }

  if (sessionsQuery.isError || exercisesQuery.isError) {
    return renderStatus(
      renderPage,
      <ErrorPanel
        message="Workout could not be loaded."
        onRetry={() => {
          void sessionsQuery.refetch();
          void exercisesQuery.refetch();
        }}
      />,
    );
  }

  const session =
    sessionsQuery.data?.find((candidate) => candidate.id === sessionId) ?? null;

  if (!session) {
    return renderStatus(
      renderPage,
      <ErrorPanel
        severity="warning"
        message="Workout not found."
        back={{ href: '/calendar', label: 'Back to calendar' }}
      />,
    );
  }

  return (
    <SessionDetail
      key={session.id}
      session={session}
      exercises={exercisesQuery.data ?? []}
      renderPage={renderPage}
    />
  );
}
