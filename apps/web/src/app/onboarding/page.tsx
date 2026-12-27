'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { OnboardingFlow } from '../../components/onboarding/OnboardingFlow';
import { StorageErrorState } from '../../components/StorageErrorState';
import { browserIdentity } from '../../core/identity';
import { pendingSharedWorkoutPath } from '../../core/share';
import { useStorageFailure } from '../../hooks/useStorageFailure';
import { useActiveUser } from '../../lib/auth';

function resolveInitialStep(accountReady: boolean): string | null {
  const session = browserIdentity.readOnboardingSession();
  const isStale = !accountReady && session?.stepId === 'finish';
  return isStale ? null : (session?.stepId ?? null);
}

export default function OnboardingPage() {
  const router = useRouter();
  const user = useActiveUser();
  const failure = useStorageFailure();
  const [pendingPath] = useState(() => pendingSharedWorkoutPath() ?? '/home');
  const signedIn = typeof user === 'string';
  const exitHref = signedIn ? pendingPath : '/';
  const shouldRedirect = signedIn && browserIdentity.isOnboardingComplete();

  useEffect(() => {
    if (shouldRedirect) {
      router.replace(exitHref);
    }
  }, [shouldRedirect, exitHref, router]);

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

  if (user === undefined || shouldRedirect) {
    return <AppLoadingOverlay />;
  }

  return (
    <OnboardingFlow
      accountName={user}
      initialStepId={resolveInitialStep(signedIn)}
      exitHref={exitHref}
    />
  );
}
