import { z } from 'zod';

export const RECORD_NAME_MAX_LENGTH = 120;

function normalizeNameKey(name: string): string {
  return name.trim().normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeExerciseName(name: string): string {
  return normalizeNameKey(name);
}

export const WORKOUT_COLORS = [
  'rose',
  'coral',
  'amber',
  'sage',
  'teal',
  'sky',
  'violet',
] as const;
export const workoutColorSchema = z.enum(WORKOUT_COLORS);
export type WorkoutColor = z.infer<typeof workoutColorSchema>;

export function workoutColorFromName(name: string): WorkoutColor {
  const key = normalizeNameKey(name);
  let hash = 0;
  for (const character of key) {
    hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  }
  return WORKOUT_COLORS[hash % WORKOUT_COLORS.length]!;
}

const exerciseIdSchema = z.string().trim().min(1).max(200);

const recordNameSchema = z.string().trim().min(1).max(RECORD_NAME_MAX_LENGTH);

export const TRACKING_TYPES = ['weight_reps', 'reps_only', 'time'] as const;
export const trackingTypeSchema = z.enum(TRACKING_TYPES);
export type TrackingType = z.infer<typeof trackingTypeSchema>;
export const DEFAULT_TRACKING_TYPE: TrackingType = 'weight_reps';

export const exerciseRecordSchema = z
  .object({
    id: exerciseIdSchema,
    name: recordNameSchema,
    nameKey: z
      .string()
      .min(1)
      .max(RECORD_NAME_MAX_LENGTH * 2),
    isCustom: z.boolean(),
    trackingType: trackingTypeSchema.default(DEFAULT_TRACKING_TYPE),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(
    (exercise) => exercise.nameKey === normalizeExerciseName(exercise.name),
    {
      message: 'nameKey must equal normalizeExerciseName(name)',
      path: ['nameKey'],
    },
  );
export type ExerciseRecord = z.infer<typeof exerciseRecordSchema>;

const workoutTemplateRecordSchema = z.object({
  id: z.uuid(),
  name: recordNameSchema,
  color: workoutColorSchema.optional(),
  exerciseIds: z.array(exerciseIdSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
});

export const workoutTemplateSchema = workoutTemplateRecordSchema.transform(
  (template) => ({
    ...template,
    color: template.color ?? workoutColorFromName(template.name),
  }),
);
export type WorkoutTemplate = z.infer<typeof workoutTemplateSchema>;

export const sessionSetSchema = z.object({
  id: z.uuid(),
  weight: z.number().nonnegative().nullable(),
  reps: z.number().int().nonnegative().nullable(),
  duration: z.number().int().nonnegative().nullable().default(null),
  parentSetId: z.uuid().nullable(),
});
export type SessionSet = z.infer<typeof sessionSetSchema>;

export const sessionExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: exerciseIdSchema,
  trackingType: trackingTypeSchema.default(DEFAULT_TRACKING_TYPE),
  sets: z.array(sessionSetSchema),
});
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;

export interface SessionSetMetrics {
  readonly weight: number | null;
  readonly reps: number | null;
  readonly duration?: number | null;
}

export function isSessionSetFilled(
  set: SessionSetMetrics,
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): boolean {
  switch (trackingType) {
    case 'weight_reps':
      return set.weight != null || set.reps != null;
    case 'reps_only':
      return set.reps != null;
    case 'time':
      return set.duration != null;
  }
}

export function isSessionSetComplete(
  set: SessionSetMetrics,
  trackingType: TrackingType = DEFAULT_TRACKING_TYPE,
): boolean {
  switch (trackingType) {
    case 'weight_reps':
      return set.weight != null && set.reps != null;
    case 'reps_only':
      return set.reps != null;
    case 'time':
      return set.duration != null;
  }
}

export const workoutSessionStatusSchema = z.enum(['active', 'completed']);
export type WorkoutSessionStatus = z.infer<typeof workoutSessionStatusSchema>;

const workoutSessionRecordSchema = z.object({
  id: z.uuid(),
  templateId: z.uuid().nullable(),
  name: recordNameSchema,
  color: workoutColorSchema.optional(),
  status: workoutSessionStatusSchema,
  startedAt: z.iso.datetime(),
  completedAt: z.iso.datetime().nullable(),
  deletedAt: z.iso.datetime().nullable().default(null),
  updatedAt: z.iso.datetime(),
  exercises: z.array(sessionExerciseSchema),
});

export const workoutSessionSchema = workoutSessionRecordSchema.transform(
  (session) => ({
    ...session,
    color: session.color ?? workoutColorFromName(session.name),
  }),
);
export type WorkoutSession = z.infer<typeof workoutSessionSchema>;

export interface GymRecords {
  readonly exercises: readonly ExerciseRecord[];
  readonly workoutTemplates: readonly WorkoutTemplate[];
  readonly workoutSessions: readonly WorkoutSession[];
}

function isEmptySet(set: SessionSet, trackingType: TrackingType): boolean {
  return !isSessionSetFilled(set, trackingType);
}

function duplicateIds<T extends { readonly id: string }>(
  records: readonly T[],
): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const record of records) {
    if (seen.has(record.id)) {
      duplicates.push(record.id);
    }
    seen.add(record.id);
  }
  return duplicates;
}

export function sessionInvariantViolations(
  session: WorkoutSession,
  exerciseIds?: ReadonlySet<string>,
): string[] {
  const violations: string[] = [];

  if (session.status === 'active') {
    if (session.completedAt !== null) {
      violations.push(`Active session ${session.id} has completedAt`);
    }
    if (session.deletedAt !== null) {
      violations.push(`Active session ${session.id} has deletedAt`);
    }
  } else if (session.completedAt === null) {
    violations.push(`Completed session ${session.id} is missing completedAt`);
  }

  const sessionExerciseIds = new Set<string>();
  const sessionExerciseRefs = new Set<string>();
  const setIds = new Set<string>();

  for (const exercise of session.exercises) {
    const trackingType = exercise.trackingType ?? DEFAULT_TRACKING_TYPE;
    if (sessionExerciseIds.has(exercise.id)) {
      violations.push(
        `Session ${session.id} repeats exercise entry: ${exercise.id}`,
      );
    }
    sessionExerciseIds.add(exercise.id);

    if (sessionExerciseRefs.has(exercise.exerciseId)) {
      violations.push(
        `Session ${session.id} repeats exercise: ${exercise.exerciseId}`,
      );
    }
    sessionExerciseRefs.add(exercise.exerciseId);

    if (exerciseIds && !exerciseIds.has(exercise.exerciseId)) {
      violations.push(
        `Session ${session.id} references unknown exercise: ${exercise.exerciseId}`,
      );
    }

    const dropsByParent = new Map<string, SessionSet[]>();
    let currentWorkingSetId: string | null = null;
    for (const set of exercise.sets) {
      if (setIds.has(set.id)) {
        violations.push(`Session ${session.id} repeats set: ${set.id}`);
      }
      setIds.add(set.id);

      if (set.parentSetId === null) {
        currentWorkingSetId = set.id;
      } else {
        if (set.parentSetId !== currentWorkingSetId) {
          violations.push(
            `Drop set ${set.id} in session ${session.id} must follow its working set`,
          );
        }
        const siblings = dropsByParent.get(set.parentSetId) ?? [];
        siblings.push(set);
        dropsByParent.set(set.parentSetId, siblings);
      }
    }

    if (session.status === 'active') {
      const lastSet = exercise.sets.at(-1);
      if (
        !lastSet ||
        lastSet.parentSetId !== null ||
        isSessionSetComplete(lastSet, trackingType)
      ) {
        violations.push(
          `Active session ${session.id} exercise ${exercise.id} must end with an incomplete working set`,
        );
      }
    }

    if (session.status === 'completed') {
      for (const set of exercise.sets) {
        if (set.parentSetId !== null && isEmptySet(set, trackingType)) {
          violations.push(
            `Completed session ${session.id} has an empty drop set: ${set.id}`,
          );
        }
        if (
          set.parentSetId === null &&
          isEmptySet(set, trackingType) &&
          (dropsByParent.get(set.id) ?? []).every((drop) =>
            isEmptySet(drop, trackingType),
          )
        ) {
          violations.push(
            `Completed session ${session.id} has an empty working set without drops: ${set.id}`,
          );
        }
      }
    }
  }

  return violations;
}

export function gymInvariantViolations(records: GymRecords): string[] {
  const violations: string[] = [];
  const exerciseIds = new Set<string>();
  const exerciseNameKeys = new Set<string>();

  for (const duplicate of duplicateIds(records.exercises)) {
    violations.push(`Duplicate exercise id: ${duplicate}`);
  }
  for (const exercise of records.exercises) {
    exerciseIds.add(exercise.id);
    if (exerciseNameKeys.has(exercise.nameKey)) {
      violations.push(`Duplicate exercise nameKey: ${exercise.nameKey}`);
    }
    exerciseNameKeys.add(exercise.nameKey);
  }

  for (const duplicate of duplicateIds(records.workoutTemplates)) {
    violations.push(`Duplicate template id: ${duplicate}`);
  }
  for (const template of records.workoutTemplates) {
    const seenExercises = new Set<string>();
    for (const exerciseId of template.exerciseIds) {
      if (seenExercises.has(exerciseId)) {
        violations.push(
          `Template ${template.id} repeats exercise: ${exerciseId}`,
        );
      }
      seenExercises.add(exerciseId);
      if (!exerciseIds.has(exerciseId)) {
        violations.push(
          `Template ${template.id} references unknown exercise: ${exerciseId}`,
        );
      }
    }
    if (template.deletedAt === null && template.exerciseIds.length === 0) {
      violations.push(`Live template ${template.id} has no exercises`);
    }
  }

  for (const duplicate of duplicateIds(records.workoutSessions)) {
    violations.push(`Duplicate session id: ${duplicate}`);
  }

  let activeSessions = 0;
  for (const session of records.workoutSessions) {
    if (session.status === 'active') {
      activeSessions += 1;
    }
    violations.push(...sessionInvariantViolations(session, exerciseIds));
  }

  if (activeSessions > 1) {
    violations.push('More than one active session');
  }

  return violations;
}
