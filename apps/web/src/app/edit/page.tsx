'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { RequireStarted } from '../../components/screen/RequireStarted';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';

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
  return (
    <RequireStarted>
      <Suspense fallback={<AppLoadingOverlay />}>
        <EditWorkoutContent />
      </Suspense>
    </RequireStarted>
  );
}
