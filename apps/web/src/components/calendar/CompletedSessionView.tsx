'use client';

import type { ExerciseRecord, WorkoutSession } from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Container,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useCompletedSessions, useExercises } from '../../hooks/useGymQueries';
import { formatSessionDate } from '../../lib/format-date';
import { useStorageState } from '../../lib/storage/storage-context';
import { ArrowBackIcon } from '../AppIcons';
import { ScreenToolbar } from '../ScreenToolbar';
import { SessionExerciseCard } from '../session/SessionExerciseCard';
import { TrackingSetRow } from '../session/TrackingSetRow';

function BackLink() {
  return (
    <IconButton
      component={Link}
      href="/calendar"
      aria-label="Back to calendar"
      size="small"
      sx={{ minWidth: 44, minHeight: 44 }}
    >
      <ArrowBackIcon fontSize="small" />
    </IconButton>
  );
}

function LoadingState() {
  return (
    <Box
      role="status"
      aria-busy
      aria-label="Loading workout"
      sx={{ display: 'flex', justifyContent: 'center', py: 6 }}
    >
      <Typography color="text.secondary">Loading…</Typography>
    </Box>
  );
}

function MessageState({ message }: { readonly message: string }) {
  return (
    <Stack spacing={2}>
      <Alert severity="warning">{message}</Alert>
      <Box>
        <Button
          component={Link}
          href="/calendar"
          variant="outlined"
          size="small"
        >
          Back to calendar
        </Button>
      </Box>
    </Stack>
  );
}

interface SessionDetailProps {
  readonly session: WorkoutSession;
  readonly exercises: readonly ExerciseRecord[];
}

function SessionDetail({ session, exercises }: SessionDetailProps) {
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(session.exercises[0] ? [session.exercises[0].id] : []),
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

  return (
    <>
      <ScreenToolbar leading={<BackLink />} title={session.name} />
      <Container maxWidth="sm" sx={{ py: 3 }}>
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
      </Container>
    </>
  );
}

export function CompletedSessionView({
  sessionId,
}: {
  readonly sessionId: string;
}) {
  const storageState = useStorageState();
  const sessionsQuery = useCompletedSessions();
  const exercisesQuery = useExercises();

  if (storageState.status === 'loading') {
    return (
      <>
        <ScreenToolbar leading={<BackLink />} title="Workout" />
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <LoadingState />
        </Container>
      </>
    );
  }

  if (storageState.status === 'error') {
    return (
      <>
        <ScreenToolbar leading={<BackLink />} title="Workout" />
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <Alert severity="error">{storageState.message}</Alert>
        </Container>
      </>
    );
  }

  if (sessionsQuery.isPending || exercisesQuery.isPending) {
    return (
      <>
        <ScreenToolbar leading={<BackLink />} title="Workout" />
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <LoadingState />
        </Container>
      </>
    );
  }

  if (sessionsQuery.isError || exercisesQuery.isError) {
    return (
      <>
        <ScreenToolbar leading={<BackLink />} title="Workout" />
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <Stack spacing={2}>
            <Alert severity="error">Workout could not be loaded.</Alert>
            <Box>
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  void sessionsQuery.refetch();
                  void exercisesQuery.refetch();
                }}
              >
                Try again
              </Button>
            </Box>
          </Stack>
        </Container>
      </>
    );
  }

  const session =
    sessionsQuery.data?.find((candidate) => candidate.id === sessionId) ?? null;

  if (!session) {
    return (
      <>
        <ScreenToolbar leading={<BackLink />} title="Workout" />
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <MessageState message="Workout not found." />
        </Container>
      </>
    );
  }

  return (
    <SessionDetail
      key={session.id}
      session={session}
      exercises={exercisesQuery.data ?? []}
    />
  );
}
