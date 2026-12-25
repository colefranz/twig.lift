'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';
import { useRequireUser } from '../../hooks/useRequireUser';

function EditWorkoutContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  return <WorkoutBuilder templateId={id} />;
}

export default function EditPage() {
  const { user, isLoading } = useRequireUser();

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return (
    <Suspense fallback={<AppLoadingOverlay />}>
      <EditWorkoutContent />
    </Suspense>
  );
}
