'use client';

import type {
  ExerciseRecord,
  TrackingType,
  WorkoutSession,
} from '@branz/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import type { GymService, SessionSetValues } from '../core/gym';
import { GymNotFoundError } from '../core/gym/errors';
import { createSerialQueue, type SerialQueue } from '../lib/serial-queue';
import { gymKeys } from '../lib/storage/query-keys';
import { useGymService } from './useGymQueries';

export interface SessionCommandQueue {
  setValues(setId: string, values: SessionSetValues): Promise<WorkoutSession>;
  setWeight(setId: string, weight: number | null): Promise<WorkoutSession>;
  setReps(setId: string, reps: number | null): Promise<WorkoutSession>;
  setDuration(setId: string, duration: number | null): Promise<WorkoutSession>;
  setTrackingType(
    exerciseId: string,
    trackingType: TrackingType,
  ): Promise<ExerciseRecord>;
  addDropSet(parentSetId: string): Promise<WorkoutSession>;
  removeSet(setId: string): Promise<WorkoutSession>;
  addExercise(exerciseId: string): Promise<WorkoutSession>;
  removeExercise(sessionExerciseId: string): Promise<WorkoutSession>;
  moveExercise(
    sessionExerciseId: string,
    toIndex: number,
  ): Promise<WorkoutSession>;
  finish(): Promise<WorkoutSession>;
  cancel(): Promise<WorkoutSession>;
}

function requireService(service: GymService | null): GymService {
  if (!service) {
    throw new Error('Workout storage is not ready.');
  }
  return service;
}

export function useSessionCommandQueue(): SessionCommandQueue {
  const service = useGymService();
  const queryClient = useQueryClient();
  const [queue] = useState<SerialQueue>(() => createSerialQueue());

  const enqueue = useCallback(
    <T>(task: () => Promise<T>): Promise<T> => queue.enqueue(task),
    [queue],
  );

  const refreshIfNotFound = useCallback(
    (error: unknown) => {
      if (error instanceof GymNotFoundError) {
        void queryClient.invalidateQueries({ queryKey: gymKeys.activeSession });
        if (error.subject === 'exercise') {
          void queryClient.invalidateQueries({ queryKey: gymKeys.exercises });
        }
      }
    },
    [queryClient],
  );

  const commitSnapshot = useCallback(
    async (snapshot: WorkoutSession): Promise<void> => {
      await queryClient.cancelQueries({ queryKey: gymKeys.activeSession });
      queryClient.setQueryData(gymKeys.activeSession, snapshot);
    },
    [queryClient],
  );

  const runActive = useCallback(
    (
      work: (gym: GymService) => Promise<WorkoutSession>,
    ): Promise<WorkoutSession> => {
      return enqueue(async () => {
        try {
          const session = await work(requireService(service));
          await commitSnapshot(session);
          return session;
        } catch (error) {
          refreshIfNotFound(error);
          throw error;
        }
      });
    },
    [commitSnapshot, enqueue, refreshIfNotFound, service],
  );

  const setTrackingType = useCallback(
    (
      exerciseId: string,
      trackingType: TrackingType,
    ): Promise<ExerciseRecord> => {
      return enqueue(async () => {
        try {
          const exercise = await requireService(
            service,
          ).setExerciseTrackingType(exerciseId, trackingType);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: gymKeys.exercises }),
            queryClient.invalidateQueries({ queryKey: gymKeys.activeSession }),
          ]);
          return exercise;
        } catch (error) {
          refreshIfNotFound(error);
          throw error;
        }
      });
    },
    [enqueue, queryClient, refreshIfNotFound, service],
  );

  const finish = useCallback((): Promise<WorkoutSession> => {
    return enqueue(async () => {
      try {
        const completed = await requireService(service).finishSession();
        await Promise.all([
          queryClient.cancelQueries({ queryKey: gymKeys.activeSession }),
          queryClient.cancelQueries({ queryKey: gymKeys.completedSessions }),
        ]);
        queryClient.setQueryData(gymKeys.activeSession, null);
        queryClient.setQueryData<WorkoutSession[]>(
          gymKeys.completedSessions,
          (current) =>
            current
              ? [
                  completed,
                  ...current.filter((session) => session.id !== completed.id),
                ]
              : [completed],
        );
        void queryClient.invalidateQueries({
          queryKey: gymKeys.completedSessions,
        });
        const lastPerformanceKey = gymKeys.lastPerformance;
        void queryClient.invalidateQueries({ queryKey: lastPerformanceKey });
        return completed;
      } catch (error) {
        refreshIfNotFound(error);
        throw error;
      }
    });
  }, [enqueue, queryClient, refreshIfNotFound, service]);

  const cancel = useCallback((): Promise<WorkoutSession> => {
    return enqueue(async () => {
      try {
        const cancelled = await requireService(service).cancelSession();
        await queryClient.cancelQueries({ queryKey: gymKeys.activeSession });
        queryClient.setQueryData(gymKeys.activeSession, null);
        return cancelled;
      } catch (error) {
        refreshIfNotFound(error);
        throw error;
      }
    });
  }, [enqueue, queryClient, refreshIfNotFound, service]);

  return useMemo<SessionCommandQueue>(
    () => ({
      setValues: (setId, values) =>
        runActive((gym) => gym.setSessionSetValues(setId, values)),
      setWeight: (setId, weight) =>
        runActive((gym) => gym.setSessionSetWeight(setId, weight)),
      setReps: (setId, reps) =>
        runActive((gym) => gym.setSessionSetReps(setId, reps)),
      setDuration: (setId, duration) =>
        runActive((gym) => gym.setSessionSetDuration(setId, duration)),
      setTrackingType,
      addDropSet: (parentSetId) =>
        runActive((gym) => gym.addDropSet(parentSetId)),
      removeSet: (setId) => runActive((gym) => gym.removeSessionSet(setId)),
      addExercise: (exerciseId) =>
        runActive((gym) => gym.addSessionExercise(exerciseId)),
      removeExercise: (sessionExerciseId) =>
        runActive((gym) => gym.removeSessionExercise(sessionExerciseId)),
      moveExercise: (sessionExerciseId, toIndex) =>
        runActive((gym) => gym.moveSessionExercise(sessionExerciseId, toIndex)),
      finish,
      cancel,
    }),
    [cancel, finish, runActive, setTrackingType],
  );
}
