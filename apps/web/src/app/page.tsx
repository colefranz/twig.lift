'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AppLoadingOverlay } from '../components/AppLoadingOverlay';
import { PublicLanding } from '../components/PublicLanding';
import { StorageErrorState } from '../components/StorageErrorState';
import { pendingSharedWorkoutPath } from '../core/share';
import { useStorageFailure } from '../hooks/useStorageFailure';
import { useStarted } from '../lib/started';

export default function LandingPage() {
  const router = useRouter();
  const started = useStarted();
  const failure = useStorageFailure();

  useEffect(() => {
    if (started === true) {
      router.replace(pendingSharedWorkoutPath() ?? '/home');
    }
  }, [started, router]);

  if (failure.isError) {
    return (
      <StorageErrorState
        message={
          failure.message ?? 'Local storage is not available in this browser.'
        }
        onRetry={failure.retry}
      />
    );
  }

  if (started === undefined || started === true) {
    return <AppLoadingOverlay />;
  }

  return <PublicLanding />;
}
