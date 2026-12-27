import type { ExerciseRecord, WorkoutTemplate } from '@branz/contracts';
import { AppError } from '../app-error';
import type { ClipboardWriter } from '../transports';
import {
  buildSharedWorkout,
  encodeSharedWorkout,
  sharedWorkoutUrl,
  type ShareableWorkout,
} from './shared-workout';

export const SHARE_LINK_SUCCESS_NOTICE =
  'Workout link copied to the clipboard.';

export const SHARE_LINK_COPY_ERROR =
  'The workout link could not be copied. Please try again.';

export const SHARE_LINK_WRITE_ERROR =
  'Couldn’t copy the workout link. Allow clipboard access and try again.';

export const SHARE_LINK_PREPARE_ERROR =
  'The workout link could not be prepared. Please try again.';

export const SHARE_LINK_NOT_READY_ERROR =
  'This workout isn’t ready to share yet. Try again in a moment.';

export type PreparedShareLink =
  | { readonly status: 'ready'; readonly url: string }
  | { readonly status: 'error'; readonly message: string };

export type PreparedTemplate = Pick<
  WorkoutTemplate,
  'id' | 'name' | 'exerciseIds'
>;

export async function createSharedWorkoutLink(
  template: ShareableWorkout,
  exercises: readonly ExerciseRecord[],
  origin: string,
  basePath?: string,
): Promise<string> {
  const code = await encodeSharedWorkout(
    buildSharedWorkout(template, exercises),
  );
  return sharedWorkoutUrl(code, origin, basePath);
}

export async function copySharedWorkoutLink(
  template: ShareableWorkout,
  exercises: readonly ExerciseRecord[],
  origin: string,
  clipboard: ClipboardWriter,
  basePath?: string,
): Promise<void> {
  const link = await createSharedWorkoutLink(
    template,
    exercises,
    origin,
    basePath,
  );
  await clipboard.writeText(link);
}

export async function prepareSharedWorkoutLinks(
  templates: readonly PreparedTemplate[],
  exercises: readonly ExerciseRecord[],
  origin: string,
  basePath?: string,
): Promise<Map<string, PreparedShareLink>> {
  const entries = await Promise.all(
    templates.map(async (template): Promise<[string, PreparedShareLink]> => {
      try {
        const url = await createSharedWorkoutLink(
          template,
          exercises,
          origin,
          basePath,
        );
        return [template.id, { status: 'ready', url }];
      } catch (error) {
        return [
          template.id,
          {
            status: 'error',
            message:
              error instanceof AppError
                ? error.message
                : SHARE_LINK_PREPARE_ERROR,
          },
        ];
      }
    }),
  );
  return new Map(entries);
}
