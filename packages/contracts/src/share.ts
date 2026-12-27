import { z } from 'zod';
import {
  RECORD_NAME_MAX_LENGTH,
  normalizeExerciseName,
  trackingTypeSchema,
} from './gym.js';

export const SHARED_WORKOUT_VERSION = 1;

const sharedWorkoutNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(RECORD_NAME_MAX_LENGTH);

export const sharedWorkoutExerciseSchema = z.strictObject({
  name: sharedWorkoutNameSchema,
  trackingType: trackingTypeSchema,
});
export type SharedWorkoutExercise = z.infer<typeof sharedWorkoutExerciseSchema>;

export const sharedWorkoutSchema = z
  .strictObject({
    version: z.literal(SHARED_WORKOUT_VERSION),
    name: sharedWorkoutNameSchema,
    exercises: z.array(sharedWorkoutExerciseSchema).min(1),
  })
  .superRefine((workout, ctx) => {
    const seen = new Set<string>();
    workout.exercises.forEach((exercise, index) => {
      const nameKey = normalizeExerciseName(exercise.name);
      if (seen.has(nameKey)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate exercise name: ${exercise.name}`,
          path: ['exercises', index, 'name'],
        });
      }
      seen.add(nameKey);
    });
  });
export type SharedWorkout = z.infer<typeof sharedWorkoutSchema>;
