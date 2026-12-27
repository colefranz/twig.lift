'use client';

import type { ExerciseRecord, WorkoutSession } from '@branz/contracts';
import { Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useCompletedSessions, useExercises } from '../../hooks/useGymQueries';
import { formatSessionDate } from '../../lib/format-date';
import { useStorageState } from '../../lib/storage/storage-context';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { SessionExerciseCard } from '../session/SessionExerciseCard';
import { TrackingSetRow } from '../session/TrackingSetRow';

interface SessionDetailProps {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
  readonly renderPage: RenderPage;
}

function SessionDetail({ session, exercises, renderPage }: SessionDetailProps) {
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(session.exercises.map((exercise) => exercise.id)),
  );
  const exerciseById = useMemo(
    () =>
      new Map(exercises.map((exercise) => [exercise.id, exercise] as const)),
    [exercises],
  );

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

  return renderPage({
    title: session.name,
    content: (
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          {formatSessionDate(session.completedAt ?? session.startedAt)}
        </Typography>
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
              structuralDisabled
              onToggle={() => handleToggle(exerciseEntry.id)}
              onRemove={() => {}}
              renderSetRow={(description) => (
                <TrackingSetRow
                  trackingType={trackingType}
                  description={description}
                  exerciseName={exerciseName}
                  inputDisabled
                  actionsDisabled
                  onWeightCommit={() => {}}
                  onRepsCommit={() => {}}
                  onDurationCommit={() => {}}
                  onAddDrop={() => {}}
                  onRemove={() => {}}
                />
              )}
            />
          );
        })}
      </Stack>
    ),
  });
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
    return renderPage({
      title: 'Workout',
      content: <LoadingState label="Loading workout" />,
    });
  }

  if (storageState.status === 'error') {
    return renderPage({
      title: 'Workout',
      content: <ErrorPanel message={storageState.message} />,
    });
  }

  if (sessionsQuery.isPending || exercisesQuery.isPending) {
    return renderPage({
      title: 'Workout',
      content: <LoadingState label="Loading workout" />,
    });
  }

  if (sessionsQuery.isError || exercisesQuery.isError) {
    return renderPage({
      title: 'Workout',
      content: (
        <ErrorPanel
          message="Workout could not be loaded."
          onRetry={() => {
            void sessionsQuery.refetch();
            void exercisesQuery.refetch();
          }}
        />
      ),
    });
  }

  const session =
    sessionsQuery.data?.find((candidate) => candidate.id === sessionId) ?? null;

  if (!session) {
    return renderPage({
      title: 'Workout',
      content: (
        <ErrorPanel
          severity="warning"
          message="Workout not found."
          back={{ href: '/calendar', label: 'Back to calendar' }}
        />
      ),
    });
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
