import {
  exerciseRecordSchema,
  normalizeExerciseName,
  type TrackingType,
} from '@branz/contracts';
import type { Storage } from '../storage';

export interface BuiltInExercise {
  readonly id: string;
  readonly name: string;
  readonly trackingType: TrackingType;
}

export const BUILT_IN_EXERCISES: readonly BuiltInExercise[] = [
  {
    id: 'barbell-bench-press',
    name: 'Barbell Bench Press',
    trackingType: 'weight_reps',
  },
  {
    id: 'dumbbell-bench-press',
    name: 'Dumbbell Bench Press',
    trackingType: 'weight_reps',
  },
  {
    id: 'incline-barbell-bench-press',
    name: 'Incline Barbell Bench Press',
    trackingType: 'weight_reps',
  },
  {
    id: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    trackingType: 'weight_reps',
  },
  {
    id: 'dumbbell-fly',
    name: 'Dumbbell Fly',
    trackingType: 'weight_reps',
  },
  {
    id: 'cable-crossover',
    name: 'Cable Crossover',
    trackingType: 'weight_reps',
  },
  {
    id: 'chest-press',
    name: 'Chest Press',
    trackingType: 'weight_reps',
  },
  { id: 'push-up', name: 'Push-Up', trackingType: 'reps_only' },
  { id: 'dip', name: 'Dip', trackingType: 'reps_only' },
  {
    id: 'overhead-press',
    name: 'Overhead Press',
    trackingType: 'weight_reps',
  },
  {
    id: 'dumbbell-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    trackingType: 'weight_reps',
  },
  { id: 'arnold-press', name: 'Arnold Press', trackingType: 'weight_reps' },
  {
    id: 'lateral-raise',
    name: 'Lateral Raise',
    trackingType: 'weight_reps',
  },
  { id: 'front-raise', name: 'Front Raise', trackingType: 'weight_reps' },
  { id: 'rear-delt-fly', name: 'Rear Delt Fly', trackingType: 'weight_reps' },
  { id: 'face-pull', name: 'Face Pull', trackingType: 'weight_reps' },
  { id: 'pull-up', name: 'Pull-Up', trackingType: 'reps_only' },
  { id: 'chin-up', name: 'Chin-Up', trackingType: 'reps_only' },
  { id: 'lat-pulldown', name: 'Lat Pulldown', trackingType: 'weight_reps' },
  { id: 'barbell-row', name: 'Barbell Row', trackingType: 'weight_reps' },
  { id: 'dumbbell-row', name: 'Dumbbell Row', trackingType: 'weight_reps' },
  {
    id: 'seated-cable-row',
    name: 'Seated Cable Row',
    trackingType: 'weight_reps',
  },
  { id: 't-bar-row', name: 'T-Bar Row', trackingType: 'weight_reps' },
  { id: 'shrug', name: 'Shrug', trackingType: 'weight_reps' },
  { id: 'deadlift', name: 'Deadlift', trackingType: 'weight_reps' },
  {
    id: 'romanian-deadlift',
    name: 'Romanian Deadlift',
    trackingType: 'weight_reps',
  },
  { id: 'sumo-deadlift', name: 'Sumo Deadlift', trackingType: 'weight_reps' },
  { id: 'back-squat', name: 'Back Squat', trackingType: 'weight_reps' },
  { id: 'front-squat', name: 'Front Squat', trackingType: 'weight_reps' },
  { id: 'goblet-squat', name: 'Goblet Squat', trackingType: 'weight_reps' },
  { id: 'leg-press', name: 'Leg Press', trackingType: 'weight_reps' },
  { id: 'lunge', name: 'Lunge', trackingType: 'weight_reps' },
  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarian Split Squat',
    trackingType: 'weight_reps',
  },
  { id: 'leg-extension', name: 'Leg Extension', trackingType: 'weight_reps' },
  { id: 'leg-curl', name: 'Leg Curl', trackingType: 'weight_reps' },
  { id: 'hip-thrust', name: 'Hip Thrust', trackingType: 'weight_reps' },
  { id: 'calf-raise', name: 'Calf Raise', trackingType: 'weight_reps' },
  { id: 'barbell-curl', name: 'Barbell Curl', trackingType: 'weight_reps' },
  { id: 'dumbbell-curl', name: 'Dumbbell Curl', trackingType: 'weight_reps' },
  { id: 'hammer-curl', name: 'Hammer Curl', trackingType: 'weight_reps' },
  {
    id: 'triceps-pushdown',
    name: 'Triceps Pushdown',
    trackingType: 'weight_reps',
  },
  { id: 'crunch', name: 'Crunch', trackingType: 'reps_only' },
  { id: 'sit-up', name: 'Sit-Up', trackingType: 'reps_only' },
  { id: 'bicycle-crunch', name: 'Bicycle Crunch', trackingType: 'reps_only' },
  { id: 'reverse-crunch', name: 'Reverse Crunch', trackingType: 'reps_only' },
  { id: 'cable-crunch', name: 'Cable Crunch', trackingType: 'weight_reps' },
  { id: 'leg-raise', name: 'Leg Raise', trackingType: 'reps_only' },
  {
    id: 'hanging-leg-raise',
    name: 'Hanging Leg Raise',
    trackingType: 'reps_only',
  },
  {
    id: 'hanging-knee-raise',
    name: 'Hanging Knee Raise',
    trackingType: 'reps_only',
  },
  { id: 'v-up', name: 'V-Up', trackingType: 'reps_only' },
  { id: 'russian-twist', name: 'Russian Twist', trackingType: 'reps_only' },
  {
    id: 'ab-wheel-rollout',
    name: 'Ab Wheel Rollout',
    trackingType: 'reps_only',
  },
  { id: 'dead-bug', name: 'Dead Bug', trackingType: 'reps_only' },
  { id: 'bird-dog', name: 'Bird Dog', trackingType: 'reps_only' },
  {
    id: 'mountain-climber',
    name: 'Mountain Climber',
    trackingType: 'reps_only',
  },
  { id: 'hollow-body-hold', name: 'Hollow Body Hold', trackingType: 'time' },
  { id: 'pallof-press', name: 'Pallof Press', trackingType: 'weight_reps' },
  {
    id: 'cable-woodchopper',
    name: 'Cable Woodchopper',
    trackingType: 'weight_reps',
  },
  { id: 'plank', name: 'Plank', trackingType: 'time' },
  { id: 'side-plank', name: 'Side Plank', trackingType: 'time' },
  { id: 'wall-sit', name: 'Wall Sit', trackingType: 'time' },
] as const;

export async function seedExerciseCatalog(storage: Storage): Promise<number> {
  return storage.gym.exercises.write(async (writer) => {
    const existing = await writer.list();
    if (existing.length > 0) {
      return 0;
    }

    let inserted = 0;

    for (const builtIn of BUILT_IN_EXERCISES) {
      const nameKey = normalizeExerciseName(builtIn.name);
      const timestamp = storage.clock.nextTimestamp();
      await writer.put(
        exerciseRecordSchema.parse({
          id: builtIn.id,
          name: builtIn.name,
          nameKey,
          isCustom: false,
          trackingType: builtIn.trackingType,
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      );
      inserted += 1;
    }

    return inserted;
  });
}
