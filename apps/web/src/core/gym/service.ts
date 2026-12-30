import {
  DEFAULT_TRACKING_TYPE,
  exerciseRecordSchema,
  normalizeExerciseName,
  sharedWorkoutExerciseSchema,
  workoutSessionSchema,
  workoutTemplateSchema,
  type ExerciseRecord,
  type SessionSet,
  type SharedWorkoutExercise,
  type TrackingType,
  type WorkoutColor,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@branz/contracts';
import { ZodError } from 'zod';
import type {
  GymWriter,
  Storage,
  WorkoutSessionsReader,
  WorkoutSessionsWriter,
} from '../storage';
import {
  ActiveSessionExistsError,
  GymNotFoundError,
  GymValidationError,
} from './errors';
import { assertGymInvariants, assertSessionInvariants } from './invariants';
import { duplicateTemplateName } from './template-draft';
import * as transitions from './transitions';
import { nextWorkoutColor } from './workout-color';

export interface CreateTemplateInput {
  readonly name: string;
  readonly color?: WorkoutColor;
  readonly exerciseIds: readonly string[];
}

export interface DuplicateTemplateOptions {
  readonly name?: string;
  readonly exerciseIds?: readonly string[];
}

export interface StartSessionOptions {
  readonly replaceActive?: boolean;
}

export interface ExerciseLastPerformance {
  readonly sessionId: string;
  readonly sessionName: string;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly trackingType: TrackingType;
  readonly sets: readonly SessionSet[];
}

export interface GymService {
  listExercises(): Promise<ExerciseRecord[]>;
  getExercise(id: string): Promise<ExerciseRecord | null>;
  findOrCreateExercise(name: string): Promise<ExerciseRecord>;
  findOrCreateExercises(
    inputs: readonly SharedWorkoutExercise[],
  ): Promise<ExerciseRecord[]>;
  setExerciseTrackingType(
    exerciseId: string,
    trackingType: TrackingType,
  ): Promise<ExerciseRecord>;

  listTemplates(): Promise<WorkoutTemplate[]>;
  getTemplate(id: string): Promise<WorkoutTemplate | null>;
  createTemplate(input: CreateTemplateInput): Promise<WorkoutTemplate>;
  updateTemplate(
    id: string,
    input: CreateTemplateInput,
  ): Promise<WorkoutTemplate>;
  duplicateTemplate(
    id: string,
    options?: DuplicateTemplateOptions,
  ): Promise<WorkoutTemplate>;
  softDeleteTemplate(id: string): Promise<WorkoutTemplate>;

  getActiveSession(): Promise<WorkoutSession | null>;
  startSession(
    templateId: string,
    options?: StartSessionOptions,
  ): Promise<WorkoutSession>;
  setSessionSetValues(
    setId: string,
    values: transitions.SessionSetValues,
  ): Promise<WorkoutSession>;
  setSessionSetWeight(
    setId: string,
    weight: number | null,
  ): Promise<WorkoutSession>;
  setSessionSetReps(
    setId: string,
    reps: number | null,
  ): Promise<WorkoutSession>;
  setSessionSetDuration(
    setId: string,
    duration: number | null,
  ): Promise<WorkoutSession>;
  addDropSet(parentSetId: string): Promise<WorkoutSession>;
  removeSessionSet(setId: string): Promise<WorkoutSession>;
  addSessionExercise(exerciseId: string): Promise<WorkoutSession>;
  removeSessionExercise(sessionExerciseId: string): Promise<WorkoutSession>;
  moveSessionExercise(
    sessionExerciseId: string,
    toIndex: number,
  ): Promise<WorkoutSession>;
  finishSession(): Promise<WorkoutSession>;
  cancelSession(): Promise<WorkoutSession>;

  listCompletedSessions(): Promise<WorkoutSession[]>;
  deleteCompletedSession(id: string): Promise<WorkoutSession>;
  getLastPerformance(
    exerciseId: string,
  ): Promise<ExerciseLastPerformance | null>;
}

type ActiveSessionTransform = (session: WorkoutSession) => WorkoutSession;
type TemplateWriter = Pick<GymWriter, 'exercises' | 'workoutTemplates'>;

async function withGymValidation<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ZodError) {
      throw new GymValidationError(
        'Workout data is invalid.',
        error.issues.map((issue) => issue.message),
      );
    }
    throw error;
  }
}

function liveTemplates(
  templates: readonly WorkoutTemplate[],
): WorkoutTemplate[] {
  return templates
    .filter((template) => template.deletedAt === null)
    .sort((left, right) => {
      if (left.createdAt !== right.createdAt) {
        return left.createdAt < right.createdAt ? -1 : 1;
      }
      if (left.id === right.id) {
        return 0;
      }
      return left.id < right.id ? -1 : 1;
    });
}

function sortedCompletedSessions(
  sessions: readonly WorkoutSession[],
): WorkoutSession[] {
  return [...sessions].sort((left, right) => {
    if (left.startedAt !== right.startedAt) {
      return left.startedAt < right.startedAt ? 1 : -1;
    }
    if (left.id === right.id) {
      return 0;
    }
    return left.id < right.id ? -1 : 1;
  });
}

async function readActiveSession(
  reader: WorkoutSessionsReader,
): Promise<WorkoutSession | null> {
  const sessions = await reader.listByStatus('active');
  return sessions[0] ?? null;
}

export function createGymService(storage: Storage): GymService {
  const clock = storage.clock;

  async function putValidatedTemplate(
    writer: TemplateWriter,
    existing: readonly WorkoutTemplate[],
    candidate: WorkoutTemplate,
    replaceId?: string,
  ): Promise<WorkoutTemplate> {
    const exercises = await writer.exercises.list();
    let nextTemplates: WorkoutTemplate[];
    if (replaceId === undefined) {
      nextTemplates = [...existing, candidate];
    } else {
      nextTemplates = existing.map((template) =>
        template.id === replaceId ? candidate : template,
      );
    }
    assertGymInvariants({
      exercises,
      workoutTemplates: nextTemplates,
      workoutSessions: [],
    });
    await writer.workoutTemplates.put(candidate);
    return candidate;
  }

  async function writeActiveSession(
    sessions: WorkoutSessionsWriter,
    transform: ActiveSessionTransform,
    exerciseIds?: ReadonlySet<string>,
  ): Promise<WorkoutSession> {
    const active = await readActiveSession(sessions);
    if (!active) {
      throw new GymNotFoundError(
        'No active workout session.',
        'active-session',
      );
    }
    const nextSession = transform(active);
    assertSessionInvariants(nextSession, exerciseIds);
    const parsed = workoutSessionSchema.parse(nextSession);
    await sessions.put(parsed);
    return parsed;
  }

  async function mutateActiveSession(
    transform: ActiveSessionTransform,
  ): Promise<WorkoutSession> {
    return withGymValidation(() =>
      storage.gym.workoutSessions.write((sessions) =>
        writeActiveSession(sessions, transform),
      ),
    );
  }

  async function setSessionSetValues(
    setId: string,
    values: transitions.SessionSetValues,
  ): Promise<WorkoutSession> {
    return mutateActiveSession((session) =>
      transitions.updateSessionSet(session, { ...values, setId }, clock),
    );
  }

  return {
    async listExercises() {
      return storage.gym.exercises.read((reader) => reader.list());
    },

    async getExercise(id) {
      return storage.gym.exercises.read((reader) => reader.get(id));
    },

    async findOrCreateExercise(name) {
      return withGymValidation(() =>
        storage.gym.exercises.write(async (writer) => {
          const nameKey = normalizeExerciseName(name);
          const existing = await writer.getByNameKey(nameKey);
          if (existing) {
            return existing;
          }
          const timestamp = clock.nextTimestamp();
          const exercise = exerciseRecordSchema.parse({
            id: clock.createId(),
            name,
            nameKey,
            isCustom: true,
            trackingType: DEFAULT_TRACKING_TYPE,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
          await writer.put(exercise);
          return exercise;
        }),
      );
    },

    async findOrCreateExercises(inputs) {
      return withGymValidation(async () => {
        if (inputs.length === 0) {
          return [];
        }
        const requested = inputs.map((input) =>
          sharedWorkoutExerciseSchema.parse(input),
        );
        return storage.gym.exercises.write(async (writer) => {
          const resolved = new Map<string, ExerciseRecord>();
          const records: ExerciseRecord[] = [];
          for (const input of requested) {
            const nameKey = normalizeExerciseName(input.name);
            let record = resolved.get(nameKey) ?? null;
            if (!record) {
              record = await writer.getByNameKey(nameKey);
            }
            if (!record) {
              const timestamp = clock.nextTimestamp();
              record = exerciseRecordSchema.parse({
                id: clock.createId(),
                name: input.name,
                nameKey,
                isCustom: true,
                trackingType: input.trackingType,
                createdAt: timestamp,
                updatedAt: timestamp,
              });
              await writer.put(record);
            }
            resolved.set(nameKey, record);
            records.push(record);
          }
          return records;
        });
      });
    },

    async setExerciseTrackingType(exerciseId, trackingType) {
      return withGymValidation(() =>
        storage.gym
          .scope(['exercises', 'workoutSessions'])
          .write(async (writer) => {
            const exercise = await writer.exercises.get(exerciseId);
            if (!exercise) {
              throw new GymNotFoundError('Exercise not found.', 'exercise');
            }
            const timestamp = clock.nextTimestamp();
            const updated = exerciseRecordSchema.parse({
              ...exercise,
              trackingType,
              updatedAt: timestamp,
            });
            const active = await readActiveSession(writer.workoutSessions);
            if (
              active &&
              active.exercises.some((entry) => entry.exerciseId === exerciseId)
            ) {
              const nextSession = transitions.updateSessionExerciseTrackingType(
                active,
                { exerciseId, trackingType },
                clock,
              );
              assertSessionInvariants(nextSession);
              const parsedSession = workoutSessionSchema.parse(nextSession);
              await writer.workoutSessions.put(parsedSession);
            }
            await writer.exercises.put(updated);
            return updated;
          }),
      );
    },

    async listTemplates() {
      const templates = await storage.gym.workoutTemplates.read((reader) =>
        reader.list(),
      );
      return liveTemplates(templates);
    },

    async getTemplate(id) {
      const template = await storage.gym.workoutTemplates.read((reader) =>
        reader.get(id),
      );
      return template && template.deletedAt === null ? template : null;
    },

    async createTemplate(input) {
      return withGymValidation(() =>
        storage.gym
          .scope(['exercises', 'workoutTemplates'])
          .write(async (writer) => {
            const existing = await writer.workoutTemplates.list();
            const timestamp = clock.nextTimestamp();
            const candidate = workoutTemplateSchema.parse({
              id: clock.createId(),
              name: input.name,
              color: input.color ?? nextWorkoutColor(existing),
              exerciseIds: [...input.exerciseIds],
              createdAt: timestamp,
              updatedAt: timestamp,
              deletedAt: null,
            });
            return putValidatedTemplate(writer, existing, candidate);
          }),
      );
    },

    async updateTemplate(id, input) {
      return withGymValidation(() =>
        storage.gym
          .scope(['exercises', 'workoutTemplates'])
          .write(async (writer) => {
            const existing = await writer.workoutTemplates.list();
            const template = existing.find((entry) => entry.id === id);
            if (!template || template.deletedAt !== null) {
              throw new GymNotFoundError(
                'Workout template not found.',
                'template',
              );
            }
            const candidate = workoutTemplateSchema.parse({
              ...template,
              name: input.name,
              color: input.color ?? template.color,
              exerciseIds: [...input.exerciseIds],
              updatedAt: clock.nextTimestamp(),
            });
            return putValidatedTemplate(writer, existing, candidate, id);
          }),
      );
    },

    async duplicateTemplate(id, options = {}) {
      return withGymValidation(() =>
        storage.gym
          .scope(['exercises', 'workoutTemplates'])
          .write(async (writer) => {
            const existing = await writer.workoutTemplates.list();
            const source = existing.find((entry) => entry.id === id);
            if (!source || source.deletedAt !== null) {
              throw new GymNotFoundError(
                'Workout template not found.',
                'template',
              );
            }
            const timestamp = clock.nextTimestamp();
            const candidate = workoutTemplateSchema.parse({
              id: clock.createId(),
              name: options.name ?? duplicateTemplateName(source.name),
              color: nextWorkoutColor(existing),
              exerciseIds: [...(options.exerciseIds ?? source.exerciseIds)],
              createdAt: timestamp,
              updatedAt: timestamp,
              deletedAt: null,
            });
            return putValidatedTemplate(writer, existing, candidate);
          }),
      );
    },

    async softDeleteTemplate(id) {
      return withGymValidation(() =>
        storage.gym.workoutTemplates.write(async (writer) => {
          const existing = await writer.get(id);
          if (!existing || existing.deletedAt !== null) {
            throw new GymNotFoundError(
              'Workout template not found.',
              'template',
            );
          }
          const timestamp = clock.nextTimestamp();
          const tombstone = workoutTemplateSchema.parse({
            ...existing,
            deletedAt: timestamp,
            updatedAt: timestamp,
          });
          await writer.put(tombstone);
          return tombstone;
        }),
      );
    },

    async getActiveSession() {
      return storage.gym.workoutSessions.read((reader) =>
        readActiveSession(reader),
      );
    },

    async startSession(templateId, options = {}) {
      return withGymValidation(() =>
        storage.gym.write(async (writer) => {
          const sessions = await writer.workoutSessions.listByStatus('active');
          const active = sessions[0] ?? null;
          if (active && !options.replaceActive) {
            throw new ActiveSessionExistsError(active.id);
          }
          const template = await writer.workoutTemplates.get(templateId);
          if (!template || template.deletedAt !== null) {
            throw new GymNotFoundError(
              'Workout template not found.',
              'template',
            );
          }
          const exercises = await writer.exercises.list();
          const exerciseIds = new Set(exercises.map((exercise) => exercise.id));
          const trackingTypes = new Map(
            exercises.map(
              (exercise) => [exercise.id, exercise.trackingType] as const,
            ),
          );
          const session = transitions.startSession(
            template,
            clock,
            trackingTypes,
          );
          assertSessionInvariants(session, exerciseIds);
          if (options.replaceActive) {
            for (const existing of sessions) {
              await writer.workoutSessions.delete(existing.id);
            }
          }
          const parsed = workoutSessionSchema.parse(session);
          await writer.workoutSessions.put(parsed);
          return parsed;
        }),
      );
    },

    setSessionSetValues,

    async setSessionSetWeight(setId, weight) {
      return setSessionSetValues(setId, { weight });
    },

    async setSessionSetReps(setId, reps) {
      return setSessionSetValues(setId, { reps });
    },

    async setSessionSetDuration(setId, duration) {
      return setSessionSetValues(setId, { duration });
    },

    async addDropSet(parentSetId) {
      return mutateActiveSession((session) =>
        transitions.addDropSet(session, { parentSetId }, clock),
      );
    },

    async removeSessionSet(setId) {
      return mutateActiveSession((session) =>
        transitions.removeSessionSet(session, setId, clock),
      );
    },

    async addSessionExercise(exerciseId) {
      return withGymValidation(() =>
        storage.gym
          .scope(['exercises', 'workoutSessions'])
          .write(async (writer) => {
            const exercises = await writer.exercises.list();
            const exercise = exercises.find(
              (candidate) => candidate.id === exerciseId,
            );
            if (!exercise) {
              throw new GymNotFoundError('Exercise not found.', 'exercise');
            }
            const exerciseIds = new Set(
              exercises.map((exercise) => exercise.id),
            );
            return writeActiveSession(
              writer.workoutSessions,
              (session) =>
                transitions.addSessionExercise(
                  session,
                  {
                    exerciseId,
                    trackingType: exercise.trackingType,
                  },
                  clock,
                ),
              exerciseIds,
            );
          }),
      );
    },

    async removeSessionExercise(sessionExerciseId) {
      return mutateActiveSession((session) =>
        transitions.removeSessionExercise(session, sessionExerciseId, clock),
      );
    },

    async moveSessionExercise(sessionExerciseId, toIndex) {
      return mutateActiveSession((session) =>
        transitions.moveSessionExercise(
          session,
          sessionExerciseId,
          toIndex,
          clock,
        ),
      );
    },

    async finishSession() {
      return mutateActiveSession((session) =>
        transitions.finishSession(session, clock),
      );
    },

    async cancelSession() {
      return withGymValidation(() =>
        storage.gym.workoutSessions.write(async (sessions) => {
          const active = await readActiveSession(sessions);
          if (!active) {
            throw new GymNotFoundError(
              'No active workout session.',
              'active-session',
            );
          }
          await sessions.delete(active.id);
          return active;
        }),
      );
    },

    async listCompletedSessions() {
      const sessions = await storage.gym.workoutSessions.read((reader) =>
        reader.listByStatus('completed'),
      );
      return sortedCompletedSessions(
        sessions.filter((session) => session.deletedAt === null),
      );
    },

    async deleteCompletedSession(id) {
      return withGymValidation(() =>
        storage.gym.workoutSessions.write(async (writer) => {
          const existing = await writer.get(id);
          if (
            !existing ||
            existing.status !== 'completed' ||
            existing.deletedAt !== null
          ) {
            throw new GymNotFoundError(
              'Completed workout not found.',
              'session',
            );
          }
          const timestamp = clock.nextTimestamp();
          const tombstone = workoutSessionSchema.parse({
            ...existing,
            deletedAt: timestamp,
            updatedAt: timestamp,
          });
          await writer.put(tombstone);
          return tombstone;
        }),
      );
    },

    async getLastPerformance(exerciseId) {
      const sessions = await storage.gym.workoutSessions.read((reader) =>
        reader.listByStatus('completed'),
      );
      for (const session of sortedCompletedSessions(
        sessions.filter((candidate) => candidate.deletedAt === null),
      )) {
        const entry = session.exercises.find(
          (exercise) => exercise.exerciseId === exerciseId,
        );
        if (!entry) {
          continue;
        }
        const sets = entry.sets.filter(
          (set) =>
            set.parentSetId === null &&
            (set.weight !== null || set.reps !== null || set.duration !== null),
        );
        if (sets.length === 0) {
          continue;
        }
        return {
          sessionId: session.id,
          sessionName: session.name,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
          trackingType: entry.trackingType,
          sets,
        };
      }
      return null;
    },
  };
}
