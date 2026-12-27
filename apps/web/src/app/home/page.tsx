'use client';

import { Button } from '@mui/material';
import Link from 'next/link';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { PageShell } from '../../components/screen/PageShell';
import { StorageErrorState } from '../../components/StorageErrorState';
import { WorkoutHome } from '../../components/workouts/WorkoutHome';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function HomePage() {
  const { user, isLoading, isError, errorMessage, retry } = useRequireUser();

  if (isError) {
    return (
      <StorageErrorState
        message={
          errorMessage ?? 'Local storage is not available in this browser.'
        }
        onRetry={retry}
      />
    );
  }

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return (
    <WorkoutHome
      renderPage={(page) => (
        <PageShell
          title="Workouts"
          actions={
            <Button
              component={Link}
              href="/create"
              variant="contained"
              size="small"
            >
              + New
            </Button>
          }
          overlays={page.overlays}
        >
          {page.content}
        </PageShell>
      )}
    />
  );
}
