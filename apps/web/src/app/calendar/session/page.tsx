'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../../components/AppLoadingOverlay';
import { BackLink } from '../../../components/screen/BackLink';
import { PageShell } from '../../../components/screen/PageShell';
import { StorageErrorState } from '../../../components/StorageErrorState';
import { CompletedSessionView } from '../../../components/calendar/CompletedSessionView';
import { useRequireUser } from '../../../hooks/useRequireUser';

function CompletedSessionContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  return (
    <CompletedSessionView
      sessionId={id}
      renderPage={(page) => (
        <PageShell
          leading={<BackLink href="/calendar" label="Back to calendar" />}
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
