import { exerciseRecordSchema, normalizeExerciseName } from '@branz/contracts';
import type { Storage } from '../storage';

export interface BuiltInExercise {
  readonly id: string;
  readonly name: string;
}

export const BUILT_IN_EXERCISES: readonly BuiltInExercise[] = [
  { id: 'barbell-bench-press', name: 'Barbell Bench Press' },
  { id: 'dumbbell-bench-press', name: 'Dumbbell Bench Press' },
  { id: 'incline-barbell-bench-press', name: 'Incline Barbell Bench Press' },
  { id: 'incline-dumbbell-press', name: 'Incline Dumbbell Press' },
  { id: 'dumbbell-fly', name: 'Dumbbell Fly' },
  { id: 'cable-crossover', name: 'Cable Crossover' },
  { id: 'chest-press', name: 'Chest Press' },
  { id: 'push-up', name: 'Push-Up' },
  { id: 'dip', name: 'Dip' },
  { id: 'overhead-press', name: 'Overhead Press' },
  { id: 'dumbbell-shoulder-press', name: 'Dumbbell Shoulder Press' },
  { id: 'arnold-press', name: 'Arnold Press' },
  { id: 'lateral-raise', name: 'Lateral Raise' },
  { id: 'front-raise', name: 'Front Raise' },
  { id: 'rear-delt-fly', name: 'Rear Delt Fly' },
  { id: 'face-pull', name: 'Face Pull' },
  { id: 'pull-up', name: 'Pull-Up' },
  { id: 'chin-up', name: 'Chin-Up' },
  { id: 'lat-pulldown', name: 'Lat Pulldown' },
  { id: 'barbell-row', name: 'Barbell Row' },
  { id: 'dumbbell-row', name: 'Dumbbell Row' },
  { id: 'seated-cable-row', name: 'Seated Cable Row' },
  { id: 't-bar-row', name: 'T-Bar Row' },
  { id: 'shrug', name: 'Shrug' },
  { id: 'deadlift', name: 'Deadlift' },
  { id: 'romanian-deadlift', name: 'Romanian Deadlift' },
  { id: 'sumo-deadlift', name: 'Sumo Deadlift' },
  { id: 'back-squat', name: 'Back Squat' },
  { id: 'front-squat', name: 'Front Squat' },
  { id: 'goblet-squat', name: 'Goblet Squat' },
  { id: 'leg-press', name: 'Leg Press' },
  { id: 'lunge', name: 'Lunge' },
  { id: 'bulgarian-split-squat', name: 'Bulgarian Split Squat' },
  { id: 'leg-extension', name: 'Leg Extension' },
  { id: 'leg-curl', name: 'Leg Curl' },
  { id: 'hip-thrust', name: 'Hip Thrust' },
  { id: 'calf-raise', name: 'Calf Raise' },
  { id: 'barbell-curl', name: 'Barbell Curl' },
  { id: 'dumbbell-curl', name: 'Dumbbell Curl' },
  { id: 'hammer-curl', name: 'Hammer Curl' },
  { id: 'triceps-pushdown', name: 'Triceps Pushdown' },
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
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      );
      inserted += 1;
    }

    return inserted;
  });
}
