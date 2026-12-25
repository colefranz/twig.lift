'use client';

import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { WorkoutHome } from '../../components/workouts/WorkoutHome';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function HomePage() {
  const { user, isLoading } = useRequireUser();

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return <WorkoutHome />;
}
