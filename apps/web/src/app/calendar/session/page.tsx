'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../../components/AppLoadingOverlay';
import { CompletedSessionView } from '../../../components/calendar/CompletedSessionView';
import { BackLink } from '../../../components/screen/BackLink';
import { PageShell } from '../../../components/screen/PageShell';
import { RequireStarted } from '../../../components/screen/RequireStarted';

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
  return (
    <RequireStarted>
      <Suspense fallback={<AppLoadingOverlay />}>
        <CompletedSessionContent />
      </Suspense>
    </RequireStarted>
  );
}
