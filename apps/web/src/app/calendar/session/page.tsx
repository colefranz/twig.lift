'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../../components/AppLoadingOverlay';
import { StorageErrorState } from '../../../components/StorageErrorState';
import { CompletedSessionView } from '../../../components/calendar/CompletedSessionView';
import { useRequireUser } from '../../../hooks/useRequireUser';

function CompletedSessionContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  return <CompletedSessionView sessionId={id} />;
}

export default function CompletedSessionPage() {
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
      <CompletedSessionContent />
    </Suspense>
  );
}
