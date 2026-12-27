'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useActiveSession, useExercises } from '../../hooks/useGymQueries';
import { useStorageState } from '../../lib/storage/storage-context';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { ActiveWorkoutSession } from './ActiveWorkoutSession';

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
        <Button
          component={Link}
          href="/home"
          variant="outlined"
          color="secondary"
          size="small"
        >
          Back to home
        </Button>
      </Box>
    </Stack>
  );
}

export interface ActiveWorkoutProps {
  readonly renderPage: RenderPage;
}

export function ActiveWorkout({ renderPage }: ActiveWorkoutProps) {
  const storageState = useStorageState();
  const activeQuery = useActiveSession();
  const exercisesQuery = useExercises();
  const [ending, setEnding] = useState(false);

  const renderState = (content: ReactNode) =>
    renderPage({ title: 'Active workout', content });

  if (storageState.status === 'loading') {
    return renderState(<LoadingState label="Loading active workout" />);
  }

  if (storageState.status === 'error') {
    return renderState(
      <ErrorPanel
        message={storageState.message}
        onRetry={storageState.retry}
        back={{ href: '/home', label: 'Back to home' }}
      />,
    );
  }

  const activeLoading =
    activeQuery.isPending ||
    (activeQuery.data === null && activeQuery.isFetching) ||
    exercisesQuery.isPending;
  if (activeLoading) {
    return renderState(<LoadingState label="Loading active workout" />);
  }

  if (activeQuery.isError || exercisesQuery.isError) {
    return renderState(
      <ErrorPanel
        message="The active workout could not be loaded."
        onRetry={() => {
          void activeQuery.refetch();
          void exercisesQuery.refetch();
        }}
        back={{ href: '/home', label: 'Back to home' }}
      />,
    );
  }

  const activeSession = activeQuery.data ?? null;
  if (!activeSession) {
    return renderState(
      ending ? (
        <LoadingState label="Loading active workout" />
      ) : (
        <ActiveEmptyState />
      ),
    );
  }

  return (
    <ActiveWorkoutSession
      key={activeSession.id}
      session={activeSession}
      exercises={exercisesQuery.data ?? []}
      ending={ending}
      onEndingChange={setEnding}
      renderPage={renderPage}
    />
  );
}
