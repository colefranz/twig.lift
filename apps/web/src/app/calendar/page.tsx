'use client';

import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { PageShell } from '../../components/screen/PageShell';
import { StorageErrorState } from '../../components/StorageErrorState';
import { CalendarPage } from '../../components/calendar/CalendarPage';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function CalendarRoutePage() {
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
    <CalendarPage
      renderPage={(page) => (
        <PageShell
          leading={page.leading}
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
