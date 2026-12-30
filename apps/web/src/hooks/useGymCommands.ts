'use client';

import type {
  ExerciseRecord,
  SharedWorkoutExercise,
  TrackingType,
  WorkoutSession,
  WorkoutTemplate,
} from '@branz/contracts';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import type {
  CreateTemplateInput,
  DuplicateTemplateOptions,
} from '../core/gym';
import { useGymService } from './useGymQueries';

export interface StartSessionVariables {
  readonly templateId: string;
  readonly replaceActive?: boolean;
}

export interface UpdateTemplateVariables {
  readonly id: string;
  readonly input: CreateTemplateInput;
}

export interface DuplicateTemplateVariables {
  readonly id: string;
  readonly options?: DuplicateTemplateOptions;
}

export interface SetExerciseTrackingTypeVariables {
  readonly exerciseId: string;
  readonly trackingType: TrackingType;
}

function requireService<T>(service: T | null): T {
  if (!service) {
    throw new Error('Workout storage is not ready.');
  }
  return service;
}

export function useStartSession(): UseMutationResult<
  WorkoutSession,
  Error,
  StartSessionVariables
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async ({ templateId, replaceActive }) => {
      return requireService(service).startSession(templateId, {
        replaceActive,
      });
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
      return requireService(service).softDeleteTemplate(id);
    },
  });
}

export function useDeleteCompletedSession(): UseMutationResult<
  WorkoutSession,
  Error,
  string
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async (id) => {
      return requireService(service).deleteCompletedSession(id);
    },
  });
}

export function useCreateTemplate(): UseMutationResult<
  WorkoutTemplate,
  Error,
  CreateTemplateInput
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async (input) => {
      return requireService(service).createTemplate(input);
    },
  });
}

export function useUpdateTemplate(): UseMutationResult<
  WorkoutTemplate,
  Error,
  UpdateTemplateVariables
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async ({ id, input }) => {
      return requireService(service).updateTemplate(id, input);
    },
  });
}

export function useDuplicateTemplate(): UseMutationResult<
  WorkoutTemplate,
  Error,
  DuplicateTemplateVariables
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async ({ id, options }) => {
      return requireService(service).duplicateTemplate(id, options);
    },
  });
}

export function useFindOrCreateExercise(): UseMutationResult<
  ExerciseRecord,
  Error,
  string
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async (name) => {
      return requireService(service).findOrCreateExercise(name);
    },
  });
}

export function useFindOrCreateExercises(): UseMutationResult<
  ExerciseRecord[],
  Error,
  readonly SharedWorkoutExercise[]
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async (inputs) => {
      return requireService(service).findOrCreateExercises(inputs);
    },
  });
}

export function useSetExerciseTrackingType(): UseMutationResult<
  ExerciseRecord,
  Error,
  SetExerciseTrackingTypeVariables
> {
  const service = useGymService();
  return useMutation({
    mutationFn: async ({ exerciseId, trackingType }) => {
      return requireService(service).setExerciseTrackingType(
        exerciseId,
        trackingType,
      );
    },
  });
}
