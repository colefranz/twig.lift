'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { StorageErrorState } from '../../components/StorageErrorState';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';
import { useRequireUser } from '../../hooks/useRequireUser';

function EditWorkoutContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  return (
    <WorkoutBuilder
      templateId={id}
      renderPage={(page) => (
        <PageShell
          leading={<BackLink href="/home" label="Back to workouts" />}
          actions={page.actions}
          overlays={page.overlays}
        >
          {page.content}
        </PageShell>
      )}
    />
  );
}

export default function EditPage() {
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
    <Suspense fallback={<AppLoadingOverlay />}>
      <EditWorkoutContent />
    </Suspense>
  );
}
