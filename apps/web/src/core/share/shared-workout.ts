import {
  SHARED_WORKOUT_VERSION,
  sharedWorkoutSchema,
  type ExerciseRecord,
  type SharedWorkout,
  type WorkoutTemplate,
} from '@branz/contracts';
import { createTransferCodec, isBackupError } from '@branz/local-first/backup';
import { withBasePath } from '../../lib/base-path';
import { APP_ERROR_CODES, AppError } from '../app-error';
import type { WorkoutDraft } from '../gym/template-draft';

export const SHARED_WORKOUT_TRANSFER_PREFIX = 'twiglift-workout1.';

export const SHARED_WORKOUT_PATH = '/create/';

export const EMPTY_SHARED_WORKOUT_MESSAGE =
  'Paste a workout share code to continue.';

export const INVALID_SHARED_WORKOUT_MESSAGE =
  'This is not a valid twig.lift workout share code. Ask for a fresh link and try again.';

export const SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE =
  'This workout references an exercise that is no longer available.';

export type ShareableWorkout = Pick<WorkoutTemplate, 'name' | 'exerciseIds'>;

const codec = createTransferCodec({
  prefix: SHARED_WORKOUT_TRANSFER_PREFIX,
  invalidMessage: INVALID_SHARED_WORKOUT_MESSAGE,
});

function invalidSharedWorkoutError(message = INVALID_SHARED_WORKOUT_MESSAGE) {
  return new AppError(message, APP_ERROR_CODES.invalidSharedWorkout);
}

export async function encodeSharedWorkout(
  workout: SharedWorkout,
): Promise<string> {
  const parsed = sharedWorkoutSchema.safeParse(workout);
  if (!parsed.success) {
    throw invalidSharedWorkoutError();
  }
  return codec.encode(parsed.data);
}

export async function decodeSharedWorkout(raw: string): Promise<SharedWorkout> {
  if (!raw.trim()) {
    throw new AppError(
      EMPTY_SHARED_WORKOUT_MESSAGE,
      APP_ERROR_CODES.emptySharedWorkout,
    );
  }

  let decoded: unknown;
  try {
    decoded = await codec.decode(raw);
  } catch (error) {
    if (isBackupError(error) && error.reason === 'invalid-transfer-code') {
      throw invalidSharedWorkoutError();
    }
    throw error;
  }

  const parsed = sharedWorkoutSchema.safeParse(decoded);
  if (!parsed.success) {
    throw invalidSharedWorkoutError();
  }
  return parsed.data;
}

export function sharedWorkoutErrorMessage(error: unknown): string {
  return error instanceof AppError
    ? error.message
    : INVALID_SHARED_WORKOUT_MESSAGE;
}

export function buildSharedWorkout(
  template: ShareableWorkout,
  exercises: readonly ExerciseRecord[],
): SharedWorkout {
  const exercisesById = new Map(
    exercises.map((exercise) => [exercise.id, exercise]),
  );

  const shared = {
    version: SHARED_WORKOUT_VERSION,
    name: template.name,
    exercises: template.exerciseIds.map((exerciseId) => {
      const exercise = exercisesById.get(exerciseId);
      if (!exercise) {
        throw invalidSharedWorkoutError(
          SHARED_WORKOUT_MISSING_EXERCISE_MESSAGE,
        );
      }
      return { name: exercise.name, trackingType: exercise.trackingType };
    }),
  };

  const parsed = sharedWorkoutSchema.safeParse(shared);
  if (!parsed.success) {
    throw invalidSharedWorkoutError();
  }
  return parsed.data;
}

export function draftFromSharedWorkout(
  workout: Pick<SharedWorkout, 'name'>,
  resolved: readonly ExerciseRecord[],
): WorkoutDraft {
  return {
    name: workout.name,
    exerciseIds: resolved.map((exercise) => exercise.id),
  };
}

export function mergeExerciseCatalog(
  catalog: readonly ExerciseRecord[],
  resolved: readonly ExerciseRecord[],
): ExerciseRecord[] {
  const seen = new Set(catalog.map((exercise) => exercise.id));
  const merged = [...catalog];
  for (const exercise of resolved) {
    if (seen.has(exercise.id)) {
      continue;
    }
    seen.add(exercise.id);
    merged.push(exercise);
  }
  return merged;
}

export function sharedWorkoutPath(code: string, basePath?: string): string {
  const path = withBasePath(SHARED_WORKOUT_PATH, basePath);
  return `${path}?share=${encodeURIComponent(code)}`;
}

export function sharedWorkoutUrl(
  code: string,
  origin: string,
  basePath?: string,
): string {
  return `${origin.replace(/\/+$/, '')}${sharedWorkoutPath(code, basePath)}`;
}
