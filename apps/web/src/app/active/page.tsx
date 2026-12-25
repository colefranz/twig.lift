'use client';

import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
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

  return <ActiveWorkout />;
}
