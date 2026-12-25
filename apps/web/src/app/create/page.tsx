'use client';

import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function CreatePage() {
  const { user, isLoading } = useRequireUser();

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return <WorkoutBuilder />;
}
