import type {
  SessionExercise,
  SessionSet,
  WorkoutSession,
  WorkoutTemplate,
} from '@branz/contracts';
import { GymNotFoundError, GymValidationError } from './errors';

export interface GymClock {
  nextTimestamp(): string;
  createId(): string;
}

export interface UpdateSessionSetInput {
  readonly setId: string;
  readonly weight?: number | null;
  readonly reps?: number | null;
}

export interface AddDropSetInput {
  readonly parentSetId: string;
}

export interface AddSessionExerciseInput {
  readonly exerciseId: string;
}

function isFilledSet(set: SessionSet): boolean {
  return set.weight !== null || set.reps !== null;
}

function isCompleteSet(set: SessionSet): boolean {
  return set.weight !== null && set.reps !== null;
}

function requireActive(session: WorkoutSession): void {
  if (session.status !== 'active') {
    throw new GymValidationError(
      'Only active workout sessions can be changed.',
    );
  }
}

function createPlaceholderSet(clock: GymClock): SessionSet {
  return {
    id: clock.createId(),
    weight: null,
    reps: null,
    parentSetId: null,
  };
}

function validateWeight(weight: number | null): void {
  if (weight === null) {
    return;
  }
  if (!Number.isFinite(weight) || weight < 0) {
    throw new GymValidationError('Weight must be a non-negative number.');
  }
}

function validateReps(reps: number | null): void {
  if (reps === null) {
    return;
  }
  if (!Number.isInteger(reps) || reps < 0) {
    throw new GymValidationError('Reps must be a non-negative integer.');
  }
}

function locateSet(
  session: WorkoutSession,
  setId: string,
): { exercise: SessionExercise; index: number; set: SessionSet } {
  for (const exercise of session.exercises) {
    const index = exercise.sets.findIndex((set) => set.id === setId);
    if (index !== -1) {
      return { exercise, index, set: exercise.sets[index]! };
    }
  }
  throw new GymNotFoundError('Set not found in the active session.', 'set');
}

function replaceExercise(
  session: WorkoutSession,
  exerciseEntryId: string,
  update: (exercise: SessionExercise) => SessionExercise,
): SessionExercise[] {
  return session.exercises.map((exercise) =>
    exercise.id === exerciseEntryId ? update(exercise) : exercise,
  );
}

export function startSession(
  template: WorkoutTemplate,
  clock: GymClock,
): WorkoutSession {
  if (template.deletedAt !== null) {
    throw new GymValidationError('Cannot start a deleted workout.');
  }
  if (template.exerciseIds.length === 0) {
    throw new GymValidationError('Workout has no exercises.');
  }
  const startedAt = clock.nextTimestamp();
  return {
    id: clock.createId(),
    templateId: template.id,
    name: template.name,
    status: 'active',
    startedAt,
    completedAt: null,
    updatedAt: startedAt,
    exercises: template.exerciseIds.map((exerciseId) => ({
      id: clock.createId(),
      exerciseId,
      sets: [createPlaceholderSet(clock)],
    })),
  };
}

export function updateSessionSet(
  session: WorkoutSession,
  input: UpdateSessionSetInput,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  if (input.weight !== undefined) {
    validateWeight(input.weight);
  }
  if (input.reps !== undefined) {
    validateReps(input.reps);
  }

  const location = locateSet(session, input.setId);
  const updatedSet: SessionSet = {
    ...location.set,
    weight: input.weight === undefined ? location.set.weight : input.weight,
    reps: input.reps === undefined ? location.set.reps : input.reps,
  };

  const sets = location.exercise.sets.map((set) =>
    set.id === input.setId ? updatedSet : set,
  );
  const isTrailingSet =
    location.index === location.exercise.sets.length - 1 &&
    updatedSet.parentSetId === null;
  if (isTrailingSet && isCompleteSet(updatedSet)) {
    sets.push(createPlaceholderSet(clock));
  }

  const exercises = replaceExercise(session, location.exercise.id, () => ({
    ...location.exercise,
    sets,
  }));
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises,
  };
}

export function addDropSet(
  session: WorkoutSession,
  input: AddDropSetInput,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  const location = locateSet(session, input.parentSetId);
  if (location.set.parentSetId !== null) {
    throw new GymValidationError('Drop sets cannot have drop sets.');
  }
  if (!isFilledSet(location.set)) {
    throw new GymValidationError('Drops require a working set with values.');
  }

  const drop: SessionSet = {
    id: clock.createId(),
    weight: null,
    reps: null,
    parentSetId: location.set.id,
  };
  let insertIndex = location.index + 1;
  while (
    insertIndex < location.exercise.sets.length &&
    location.exercise.sets[insertIndex]!.parentSetId === location.set.id
  ) {
    insertIndex += 1;
  }
  const sets = [...location.exercise.sets];
  sets.splice(insertIndex, 0, drop);
  const exercises = replaceExercise(session, location.exercise.id, () => ({
    ...location.exercise,
    sets,
  }));
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises,
  };
}

export function removeSessionSet(
  session: WorkoutSession,
  setId: string,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  const location = locateSet(session, setId);
  if (location.index === location.exercise.sets.length - 1) {
    throw new GymValidationError('The trailing placeholder cannot be deleted.');
  }

  const sets = location.exercise.sets.filter(
    (set) => set.id !== setId && set.parentSetId !== setId,
  );
  const exercises = replaceExercise(session, location.exercise.id, () => ({
    ...location.exercise,
    sets,
  }));
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises,
  };
}

export function addSessionExercise(
  session: WorkoutSession,
  input: AddSessionExerciseInput,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  if (
    session.exercises.some((entry) => entry.exerciseId === input.exerciseId)
  ) {
    throw new GymValidationError('Exercise is already in this session.');
  }

  const entry: SessionExercise = {
    id: clock.createId(),
    exerciseId: input.exerciseId,
    sets: [createPlaceholderSet(clock)],
  };
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises: [...session.exercises, entry],
  };
}

export function removeSessionExercise(
  session: WorkoutSession,
  sessionExerciseId: string,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  if (!session.exercises.some((entry) => entry.id === sessionExerciseId)) {
    throw new GymNotFoundError(
      'Session exercise not found.',
      'session-exercise',
    );
  }
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises: session.exercises.filter(
      (entry) => entry.id !== sessionExerciseId,
    ),
  };
}

function cleanupExerciseSets(sets: readonly SessionSet[]): SessionSet[] {
  const cleaned: SessionSet[] = [];
  let index = 0;
  while (index < sets.length) {
    const workingSet = sets[index]!;
    index += 1;
    if (workingSet.parentSetId !== null) {
      continue;
    }
    const drops: SessionSet[] = [];
    while (index < sets.length && sets[index]!.parentSetId !== null) {
      const drop = sets[index]!;
      index += 1;
      if (drop.parentSetId === workingSet.id && isFilledSet(drop)) {
        drops.push(drop);
      }
    }
    if (isFilledSet(workingSet) || drops.length > 0) {
      cleaned.push(workingSet, ...drops);
    }
  }
  return cleaned;
}

export function finishSession(
  session: WorkoutSession,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  const completedAt = clock.nextTimestamp();
  return {
    ...session,
    status: 'completed',
    completedAt,
    updatedAt: completedAt,
    exercises: session.exercises.map((exercise) => ({
      ...exercise,
      sets: cleanupExerciseSets(exercise.sets),
    })),
  };
}
