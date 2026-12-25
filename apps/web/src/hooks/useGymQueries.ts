'use client';

import type {
  ExerciseRecord,
  WorkoutSession,
  WorkoutTemplate,
} from '@branz/contracts';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { ExerciseLastPerformance, GymService } from '../core/gym';
import { gymKeys } from '../lib/storage/query-keys';
import { useStorageState } from '../lib/storage/storage-context';

function requireGymService(service: GymService | null): GymService {
  if (!service) {
    throw new Error('Workout storage is not ready.');
  }
  return service;
}

export function useGymService(): GymService | null {
  const state = useStorageState();
  return state.status === 'ready' ? state.runtime.gym : null;
}

export function useExercises(): UseQueryResult<ExerciseRecord[]> {
  const service = useGymService();
  return useQuery({
    queryKey: gymKeys.exercises,
    queryFn: () => requireGymService(service).listExercises(),
    enabled: service !== null,
  });
}

export function useWorkoutTemplates(): UseQueryResult<WorkoutTemplate[]> {
  const service = useGymService();
  return useQuery({
    queryKey: gymKeys.templates,
    queryFn: () => requireGymService(service).listTemplates(),
    enabled: service !== null,
  });
}

export function useWorkoutTemplate(
  id: string | null | undefined,
): UseQueryResult<WorkoutTemplate | null> {
  const service = useGymService();
  const templateId = id ?? '';
  return useQuery({
    queryKey: gymKeys.workoutTemplate(templateId),
    queryFn: () => requireGymService(service).getTemplate(templateId),
    enabled: service !== null && templateId.length > 0,
  });
}

export function useActiveSession(): UseQueryResult<WorkoutSession | null> {
  const service = useGymService();
  return useQuery({
    queryKey: gymKeys.activeSession,
    queryFn: () => requireGymService(service).getActiveSession(),
    enabled: service !== null,
  });
}

export function useCompletedSessions(): UseQueryResult<WorkoutSession[]> {
  const service = useGymService();
  return useQuery({
    queryKey: gymKeys.completedSessions,
    queryFn: () => requireGymService(service).listCompletedSessions(),
    enabled: service !== null,
  });
}

export function useLastPerformance(
  exerciseId: string | null | undefined,
): UseQueryResult<ExerciseLastPerformance | null> {
  const service = useGymService();
  const id = exerciseId ?? '';
  return useQuery({
    queryKey: gymKeys.lastPerformanceFor(id),
    queryFn: () => requireGymService(service).getLastPerformance(id),
    enabled: service !== null && id.length > 0,
  });
}
