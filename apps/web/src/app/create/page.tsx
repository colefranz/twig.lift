'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { RequireStarted } from '../../components/screen/RequireStarted';
import type { RenderPage } from '../../components/screen/page-model';
import { SharedWorkoutEntry } from '../../components/workouts/SharedWorkoutEntry';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';

const renderCreatePage: RenderPage = (page) => (
  <PageShell
    leading={<BackLink href="/home" label="Back to workouts" />}
    title="Create workout"
    actions={page.actions}
    overlays={page.overlays}
  >
    {page.content}
  </PageShell>
);

function CreatePageContent() {
  const searchParams = useSearchParams();
  const shareCode = searchParams.get('share');

  if (shareCode !== null) {
    return (
      <SharedWorkoutEntry code={shareCode} renderPage={renderCreatePage} />
    );
  }

  return (
    <RequireStarted>
      <WorkoutBuilder renderPage={renderCreatePage} />
    </RequireStarted>
  );
}

export default function CreatePage() {
  return (
    <Suspense fallback={<AppLoadingOverlay />}>
      <CreatePageContent />
    </Suspense>
  );
}
