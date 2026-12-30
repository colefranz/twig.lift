import type { ReactNode } from 'react';
import type {
  useExercises,
  useWorkoutTemplates,
} from '../../hooks/useGymQueries';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';

export function exercisesQueryFallback(
  query: ReturnType<typeof useExercises>,
  loadingLabel = 'Loading workout builder',
): ReactNode {
  if (query.isPending) {
    return <LoadingState label={loadingLabel} />;
  }

  if (query.isError && query.data === undefined) {
    return (
      <ErrorPanel
        message="Exercises could not be loaded."
        onRetry={() => {
          void query.refetch();
        }}
        back={{ href: '/home', label: 'Back to home' }}
      />
    );
  }

  return null;
}

export function workoutTemplatesQueryFallback(
  query: ReturnType<typeof useWorkoutTemplates>,
  loadingLabel = 'Loading workout builder',
): ReactNode {
  if (query.isPending) {
    return <LoadingState label={loadingLabel} />;
  }

  if (query.isError && query.data === undefined) {
    return (
      <ErrorPanel
        message="Workouts could not be loaded."
        onRetry={() => {
          void query.refetch();
        }}
        back={{ href: '/home', label: 'Back to home' }}
      />
    );
  }

  return null;
}
