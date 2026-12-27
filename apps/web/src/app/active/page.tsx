'use client';

import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { StorageErrorState } from '../../components/StorageErrorState';
import { ActiveWorkout } from '../../components/session/ActiveWorkout';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function ActivePage() {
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
    <ActiveWorkout
      renderPage={(page) => (
        <PageShell
          leading={<BackLink href="/home" label="Back to workouts" />}
          title={page.title}
          actions={page.actions}
          overlays={page.overlays}
        >
          {page.content}
        </PageShell>
      )}
    />
  );
}
