'use client';

import type { WorkoutSession, WorkoutTemplate } from '@branz/contracts';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { useGymService } from './useGymQueries';

export interface StartSessionVariables {
  readonly templateId: string;
  readonly replaceActive?: boolean;
}

export function useStartSession(): UseMutationResult<
  WorkoutSession,
  Error,
  StartSessionVariables
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async ({ templateId, replaceActive }) => {
      if (!service) {
        throw new Error('Workout storage is not ready.');
      }
      return service.startSession(templateId, { replaceActive });
    },
  });
}

export function useSoftDeleteTemplate(): UseMutationResult<
  WorkoutTemplate,
  Error,
  string
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async (id) => {
      if (!service) {
        throw new Error('Workout storage is not ready.');
      }
      return service.softDeleteTemplate(id);
    },
  });
}
