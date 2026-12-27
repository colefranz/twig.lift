'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AppLoadingOverlay } from '../components/AppLoadingOverlay';
import { PublicLanding } from '../components/PublicLanding';
import { StorageErrorState } from '../components/StorageErrorState';
import { pendingSharedWorkoutPath } from '../core/share';
import { useStorageFailure } from '../hooks/useStorageFailure';
import { useActiveUser } from '../lib/auth';

export default function LandingPage() {
  const router = useRouter();
  const user = useActiveUser();
  const failure = useStorageFailure();

  useEffect(() => {
    if (typeof user === 'string') {
      router.replace(pendingSharedWorkoutPath() ?? '/home');
    }
  }, [user, router]);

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

  if (user === undefined || typeof user === 'string') {
    return <AppLoadingOverlay />;
  }

  return <PublicLanding />;
}
