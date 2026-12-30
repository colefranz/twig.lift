import {
  DEFAULT_TRACKING_TYPE,
  isSessionSetComplete,
  isSessionSetFilled,
  type SessionExercise,
  type SessionSet,
  type TrackingType,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@branz/contracts';
import { GymNotFoundError, GymValidationError } from './errors';
import { moveToIndex } from './ordering';

export interface GymClock {
  nextTimestamp(): string;
  createId(): string;
}

export interface SessionSetValues {
  readonly weight?: number | null;
  readonly reps?: number | null;
  readonly duration?: number | null;
}

export interface UpdateSessionSetInput extends SessionSetValues {
  readonly setId: string;
}

export interface AddDropSetInput {
  readonly parentSetId: string;
}

export interface AddSessionExerciseInput {
  readonly exerciseId: string;
  readonly trackingType?: TrackingType;
}

export interface UpdateSessionExerciseTrackingTypeInput {
  readonly exerciseId: string;
  readonly trackingType: TrackingType;
}

function requireActive(session: WorkoutSession): void {
  if (session.status !== 'active') {
    throw new GymValidationError(
      'Only active workout sessions can be changed.',
    );
  }
}

function trackingTypeOf(exercise: SessionExercise): TrackingType {
  return exercise.trackingType ?? DEFAULT_TRACKING_TYPE;
}

function createPlaceholderSet(clock: GymClock): SessionSet {
  return {
    id: clock.createId(),
    weight: null,
    reps: null,
    duration: null,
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

function validateDuration(duration: number | null): void {
  if (duration === null) {
    return;
  }
  if (!Number.isInteger(duration) || duration < 0) {
    throw new GymValidationError(
      'Duration must be a non-negative whole number of seconds.',
    );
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
  trackingTypes?: ReadonlyMap<string, TrackingType>,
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
    color: template.color,
    status: 'active',
    startedAt,
    completedAt: null,
    deletedAt: null,
    updatedAt: startedAt,
    exercises: template.exerciseIds.map((exerciseId) => ({
      id: clock.createId(),
      exerciseId,
      trackingType: trackingTypes?.get(exerciseId) ?? DEFAULT_TRACKING_TYPE,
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
  if (input.duration !== undefined) {
    validateDuration(input.duration);
  }

  const location = locateSet(session, input.setId);
  const updatedSet: SessionSet = {
    ...location.set,
    weight: input.weight === undefined ? location.set.weight : input.weight,
    reps: input.reps === undefined ? location.set.reps : input.reps,
    duration:
      input.duration === undefined
        ? (location.set.duration ?? null)
        : input.duration,
  };

  const sets = location.exercise.sets.map((set) =>
    set.id === input.setId ? updatedSet : set,
  );
  const trackingType = trackingTypeOf(location.exercise);
  const isTrailingSet =
    location.index === location.exercise.sets.length - 1 &&
    updatedSet.parentSetId === null;
  if (isTrailingSet && isSessionSetComplete(updatedSet, trackingType)) {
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
  if (!isSessionSetFilled(location.set, trackingTypeOf(location.exercise))) {
    throw new GymValidationError('Drops require a working set with values.');
  }

  const drop: SessionSet = {
    id: clock.createId(),
    weight: null,
    reps: null,
    duration: null,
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
    trackingType: input.trackingType ?? DEFAULT_TRACKING_TYPE,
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

export function moveSessionExercise(
  session: WorkoutSession,
  sessionExerciseId: string,
  toIndex: number,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  const fromIndex = session.exercises.findIndex(
    (entry) => entry.id === sessionExerciseId,
  );
  if (fromIndex === -1) {
    throw new GymNotFoundError(
      'Session exercise not found.',
      'session-exercise',
    );
  }
  if (
    !Number.isInteger(toIndex) ||
    toIndex < 0 ||
    toIndex >= session.exercises.length
  ) {
    throw new GymValidationError('Exercise position is out of range.');
  }
  if (fromIndex === toIndex) {
    return session;
  }
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises: moveToIndex(session.exercises, fromIndex, toIndex),
  };
}

export function updateSessionExerciseTrackingType(
  session: WorkoutSession,
  input: UpdateSessionExerciseTrackingTypeInput,
  clock: GymClock,
): WorkoutSession {
  requireActive(session);
  let changed = false;
  const exercises = session.exercises.map((entry) => {
    if (entry.exerciseId !== input.exerciseId) {
      return entry;
    }
    changed = true;
    const sets = [...entry.sets];
    const lastSet = sets.at(-1);
    if (
      lastSet &&
      lastSet.parentSetId === null &&
      isSessionSetComplete(lastSet, input.trackingType)
    ) {
      sets.push(createPlaceholderSet(clock));
    }
    return {
      ...entry,
      trackingType: input.trackingType,
      sets,
    };
  });
  if (!changed) {
    return session;
  }
  return {
    ...session,
    updatedAt: clock.nextTimestamp(),
    exercises,
  };
}

function cleanupExerciseSets(
  sets: readonly SessionSet[],
  trackingType: TrackingType,
): SessionSet[] {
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
      if (
        drop.parentSetId === workingSet.id &&
        isSessionSetFilled(drop, trackingType)
      ) {
        drops.push(drop);
      }
    }
    if (isSessionSetFilled(workingSet, trackingType) || drops.length > 0) {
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
      sets: cleanupExerciseSets(exercise.sets, trackingTypeOf(exercise)),
    })),
  };
}
