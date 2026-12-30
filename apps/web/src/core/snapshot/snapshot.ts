import {
  STORAGE_SNAPSHOT_VERSION,
  storageSnapshotSchema,
  type ExerciseRecord,
  type SessionExercise,
  type SessionSet,
  type StorageSnapshot,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@branz/contracts';
import {
  createSnapshotEngine,
  type SnapshotEvents,
  type SnapshotKeyPolicy,
  type SnapshotTransportCapability,
} from '@branz/local-first/snapshot';
import { APP_ERROR_CODES, AppError } from '../app-error';
import type { SnapshotContents, Storage } from '../storage';

export type { SnapshotKeyPolicy, SnapshotTransportCapability };

export const EMPTY_SNAPSHOT_WARNING = 'This snapshot contains no workout data.';

export const NO_ACTIVE_WORKOUTS_WARNING =
  'This snapshot contains no active templates or sessions.';

export const FUTURE_SNAPSHOT_ERROR =
  'This snapshot contains records dated in the future. Check the device clock and try again.';

export interface SnapshotCounts {
  readonly exercises: number;
  readonly customExercises: number;
  readonly templates: number;
  readonly activeSessions: number;
  readonly completedSessions: number;
}

export interface SnapshotChanges {
  readonly added: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly removed: number;
  readonly tombstones: number;
}

export interface StagedSnapshot {
  readonly snapshot: StorageSnapshot;
  readonly counts: SnapshotCounts;
  readonly localCounts: SnapshotCounts;
  readonly changes: SnapshotChanges;
  readonly warnings: readonly string[];
}

export interface SnapshotApplyOutcome {
  readonly counts: SnapshotCounts;
}

export interface SnapshotAppliedEvent {
  readonly snapshot: StorageSnapshot;
  readonly outcome: SnapshotApplyOutcome;
}

export type SnapshotAppliedListener = (
  event: SnapshotAppliedEvent,
) => void | Promise<void>;

export interface SnapshotService {
  exportLocal(): Promise<StorageSnapshot>;
  validate(value: unknown): StorageSnapshot;
  normalize(snapshot: StorageSnapshot): StorageSnapshot;
  equal(left: StorageSnapshot, right: StorageSnapshot): boolean;
  reconcile(local: StorageSnapshot, incoming: StorageSnapshot): StorageSnapshot;
  readonly keyPolicy: SnapshotKeyPolicy<StorageSnapshot>;
  stage(value: unknown): Promise<StagedSnapshot>;
  apply(value: unknown): Promise<SnapshotApplyOutcome>;
  subscribe(listener: SnapshotAppliedListener): () => void;
}

export interface SnapshotServiceOptions {
  readonly events?: SnapshotEvents<SnapshotAppliedEvent>;
}

export interface SnapshotValidationOptions {
  readonly now?: Date;
}

export class InvalidSnapshotError extends AppError {
  constructor(message = 'This is not a valid twig.lift snapshot.') {
    super(message, APP_ERROR_CODES.invalidSnapshot);
    this.name = 'InvalidSnapshotError';
  }
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalJson(entry)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return `{${entries
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
    .join(',')}}`;
}

interface VersionedRecord {
  readonly id: string;
  readonly updatedAt: string;
}

function isTombstone(record: unknown): boolean {
  return (
    typeof record === 'object' &&
    record !== null &&
    'deletedAt' in record &&
    (record as { readonly deletedAt: unknown }).deletedAt !== null
  );
}

function preferRecord<T extends VersionedRecord>(
  candidate: T,
  current: T,
): boolean {
  const candidateTime = Date.parse(candidate.updatedAt);
  const currentTime = Date.parse(current.updatedAt);
  if (
    Number.isFinite(candidateTime) &&
    Number.isFinite(currentTime) &&
    candidateTime !== currentTime
  ) {
    return candidateTime > currentTime;
  }
  const candidateTombstone = isTombstone(candidate);
  const currentTombstone = isTombstone(current);
  if (candidateTombstone !== currentTombstone) {
    return candidateTombstone;
  }
  return canonicalJson(candidate) > canonicalJson(current);
}

function compareById(left: VersionedRecord, right: VersionedRecord): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

function dedupeRecords<T extends VersionedRecord>(records: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const record of records) {
    const existing = byId.get(record.id);
    if (!existing || preferRecord(record, existing)) {
      byId.set(record.id, record);
    }
  }
  return [...byId.values()].sort(compareById);
}

function preferActiveSession(
  candidate: WorkoutSession,
  current: WorkoutSession,
): boolean {
  const candidateStarted = Date.parse(candidate.startedAt);
  const currentStarted = Date.parse(current.startedAt);
  if (
    Number.isFinite(candidateStarted) &&
    Number.isFinite(currentStarted) &&
    candidateStarted !== currentStarted
  ) {
    return candidateStarted > currentStarted;
  }
  return preferRecord(candidate, current);
}

function retainMostRecentActiveSession(
  sessions: readonly WorkoutSession[],
): WorkoutSession[] {
  let active: WorkoutSession | null = null;
  for (const session of sessions) {
    if (session.status !== 'active') {
      continue;
    }
    if (!active || preferActiveSession(session, active)) {
      active = session;
    }
  }
  if (!active) {
    return [...sessions];
  }
  return sessions.filter(
    (session) => session.status !== 'active' || session.id === active.id,
  );
}

function assertNoFutureTimestamps(
  snapshot: StorageSnapshot,
  options: SnapshotValidationOptions,
): void {
  const { now } = options;
  if (!now) {
    return;
  }
  const nowTime = now.getTime();
  const timestamps: string[] = [];
  for (const exercise of snapshot.exercises) {
    timestamps.push(exercise.createdAt, exercise.updatedAt);
  }
  for (const template of snapshot.workoutTemplates) {
    timestamps.push(template.createdAt, template.updatedAt);
    if (template.deletedAt !== null) {
      timestamps.push(template.deletedAt);
    }
  }
  for (const session of snapshot.workoutSessions) {
    timestamps.push(session.startedAt, session.updatedAt);
    if (session.completedAt !== null) {
      timestamps.push(session.completedAt);
    }
    if (session.deletedAt !== null) {
      timestamps.push(session.deletedAt);
    }
  }
  for (const timestamp of timestamps) {
    if (Date.parse(timestamp) > nowTime) {
      throw new InvalidSnapshotError(FUTURE_SNAPSHOT_ERROR);
    }
  }
}

/**
 * Validates a snapshot payload. When `options.now` is supplied, record
 * timestamps later than `now` are rejected; otherwise that check is skipped.
 */
export function validateSnapshot(
  value: unknown,
  options: SnapshotValidationOptions = {},
): StorageSnapshot {
  const parsed = storageSnapshotSchema.safeParse(value);
  if (!parsed.success) {
    throw new InvalidSnapshotError();
  }
  assertNoFutureTimestamps(parsed.data, options);
  return parsed.data;
}

export function normalizeSnapshot(
  snapshot: StorageSnapshot,
  options: SnapshotValidationOptions = {},
): StorageSnapshot {
  assertNoFutureTimestamps(snapshot, options);
  return {
    version: snapshot.version,
    exportedAt: snapshot.exportedAt,
    exercises: dedupeRecords(snapshot.exercises),
    workoutTemplates: dedupeRecords(snapshot.workoutTemplates),
    workoutSessions: dedupeRecords(snapshot.workoutSessions),
  };
}

export function snapshotsEqual(
  left: StorageSnapshot,
  right: StorageSnapshot,
): boolean {
  if (left.version !== right.version) {
    return false;
  }
  const normalizedLeft = normalizeSnapshot(left);
  const normalizedRight = normalizeSnapshot(right);
  return (
    canonicalJson({
      exercises: normalizedLeft.exercises,
      workoutTemplates: normalizedLeft.workoutTemplates,
      workoutSessions: normalizedLeft.workoutSessions,
    }) ===
    canonicalJson({
      exercises: normalizedRight.exercises,
      workoutTemplates: normalizedRight.workoutTemplates,
      workoutSessions: normalizedRight.workoutSessions,
    })
  );
}

function laterExportedAt(left: string, right: string): string {
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) {
    return rightTime > leftTime ? right : left;
  }
  return right > left ? right : left;
}

export function reconcileSnapshots(
  local: StorageSnapshot,
  incoming: StorageSnapshot,
): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: laterExportedAt(local.exportedAt, incoming.exportedAt),
    exercises: dedupeRecords([...local.exercises, ...incoming.exercises]),
    workoutTemplates: dedupeRecords([
      ...local.workoutTemplates,
      ...incoming.workoutTemplates,
    ]),
    workoutSessions: retainMostRecentActiveSession(
      dedupeRecords([...local.workoutSessions, ...incoming.workoutSessions]),
    ),
  };
}

export function snapshotCounts(snapshot: StorageSnapshot): SnapshotCounts {
  let customExercises = 0;
  for (const exercise of snapshot.exercises) {
    if (exercise.isCustom) {
      customExercises += 1;
    }
  }
  let templates = 0;
  for (const template of snapshot.workoutTemplates) {
    if (template.deletedAt === null) {
      templates += 1;
    }
  }
  let activeSessions = 0;
  let completedSessions = 0;
  for (const session of snapshot.workoutSessions) {
    if (session.status === 'active' && session.deletedAt === null) {
      activeSessions += 1;
    } else if (session.status === 'completed' && session.deletedAt === null) {
      completedSessions += 1;
    }
  }
  return {
    exercises: snapshot.exercises.length,
    customExercises,
    templates,
    activeSessions,
    completedSessions,
  };
}

function pickExercise(exercise: ExerciseRecord): ExerciseRecord {
  return {
    id: exercise.id,
    name: exercise.name,
    nameKey: exercise.nameKey,
    isCustom: exercise.isCustom,
    trackingType: exercise.trackingType,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt,
  };
}

function pickTemplate(template: WorkoutTemplate): WorkoutTemplate {
  return {
    id: template.id,
    name: template.name,
    color: template.color,
    exerciseIds: [...template.exerciseIds],
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    deletedAt: template.deletedAt,
  };
}

function pickSet(set: SessionSet): SessionSet {
  return {
    id: set.id,
    weight: set.weight,
    reps: set.reps,
    duration: set.duration,
    parentSetId: set.parentSetId,
  };
}

function pickSessionExercise(exercise: SessionExercise): SessionExercise {
  return {
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    trackingType: exercise.trackingType,
    sets: exercise.sets.map(pickSet),
  };
}

function pickSession(session: WorkoutSession): WorkoutSession {
  return {
    id: session.id,
    templateId: session.templateId,
    name: session.name,
    color: session.color,
    status: session.status,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    deletedAt: session.deletedAt,
    updatedAt: session.updatedAt,
    exercises: session.exercises.map(pickSessionExercise),
  };
}

export function forTransport(
  snapshot: StorageSnapshot,
  capability: SnapshotTransportCapability,
): StorageSnapshot {
  if (capability.carriesSecrets) {
    return snapshot;
  }
  const parsed = storageSnapshotSchema.safeParse(snapshot);
  if (!parsed.success) {
    throw new InvalidSnapshotError();
  }
  const { version, exportedAt, exercises, workoutTemplates, workoutSessions } =
    parsed.data;
  return {
    version,
    exportedAt,
    exercises: exercises.map(pickExercise),
    workoutTemplates: workoutTemplates.map(pickTemplate),
    workoutSessions: workoutSessions.map(pickSession),
  };
}

interface ChangeAccumulator {
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  tombstones: number;
}

function accumulateChanges<T extends { readonly id: string }>(
  accumulator: ChangeAccumulator,
  local: readonly T[],
  incoming: readonly T[],
  isTombstoneRecord: (record: T) => boolean = () => false,
): void {
  const localById = new Map(local.map((record) => [record.id, record]));
  const incomingIds = new Set(incoming.map((record) => record.id));

  for (const record of incoming) {
    if (isTombstoneRecord(record)) {
      accumulator.tombstones += 1;
    }
    const existing = localById.get(record.id);
    if (!existing) {
      accumulator.added += 1;
      continue;
    }
    if (canonicalJson(existing) === canonicalJson(record)) {
      accumulator.unchanged += 1;
    } else {
      accumulator.updated += 1;
    }
  }

  for (const record of local) {
    if (!incomingIds.has(record.id)) {
      accumulator.removed += 1;
    }
  }
}

function countChanges(
  local: StorageSnapshot,
  incoming: StorageSnapshot,
): SnapshotChanges {
  const accumulator: ChangeAccumulator = {
    added: 0,
    updated: 0,
    unchanged: 0,
    removed: 0,
    tombstones: 0,
  };
  accumulateChanges(accumulator, local.exercises, incoming.exercises);
  accumulateChanges(
    accumulator,
    local.workoutTemplates,
    incoming.workoutTemplates,
    (template) => template.deletedAt !== null,
  );
  accumulateChanges(
    accumulator,
    local.workoutSessions,
    incoming.workoutSessions,
    (session) => session.deletedAt !== null,
  );
  return accumulator;
}

function stageWarnings(snapshot: StorageSnapshot): string[] {
  const empty =
    snapshot.exercises.length === 0 &&
    snapshot.workoutTemplates.length === 0 &&
    snapshot.workoutSessions.length === 0;
  if (empty) {
    return [EMPTY_SNAPSHOT_WARNING];
  }
  const hasActiveWorkouts =
    snapshot.workoutTemplates.some((template) => template.deletedAt === null) ||
    snapshot.workoutSessions.some((session) => session.deletedAt === null);
  if (!hasActiveWorkouts) {
    return [NO_ACTIVE_WORKOUTS_WARNING];
  }
  return [];
}

function snapshotOfContents(
  contents: SnapshotContents,
  exportedAt: string,
): StorageSnapshot {
  return normalizeSnapshot({
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt,
    exercises: contents.exercises,
    workoutTemplates: contents.workoutTemplates,
    workoutSessions: contents.workoutSessions,
  });
}

export function createSnapshotService(
  storage: Storage,
  options: SnapshotServiceOptions = {},
): SnapshotService {
  return createSnapshotEngine<
    StorageSnapshot,
    StagedSnapshot,
    void,
    SnapshotApplyOutcome,
    SnapshotAppliedEvent
  >({
    clock: storage.clock,
    validationCeiling: () => new Date(storage.clock.nextTimestamp()),
    parse: (value, context) => validateSnapshot(value, { now: context.now }),
    normalize: (snapshot, context) =>
      normalizeSnapshot(snapshot, { now: context.now }),
    exportLocal: async (exportedAt) => {
      const contents = await storage.snapshot.readAll();
      return snapshotOfContents(contents, exportedAt);
    },
    equal: snapshotsEqual,
    reconcile: reconcileSnapshots,
    forTransport,
    replaceLocal: (snapshot, writeOptions) =>
      storage.snapshot.replaceAll(
        {
          exercises: snapshot.exercises,
          workoutTemplates: snapshot.workoutTemplates,
          workoutSessions: snapshot.workoutSessions,
        },
        { origin: writeOptions.origin },
      ),
    stage: async (snapshot) => {
      const contents = await storage.snapshot.readAll();
      const local = snapshotOfContents(contents, snapshot.exportedAt);

      return {
        snapshot,
        counts: snapshotCounts(snapshot),
        localCounts: snapshotCounts(local),
        changes: countChanges(local, snapshot),
        warnings: stageWarnings(snapshot),
      };
    },
    outcome: (snapshot) => ({
      counts: snapshotCounts(snapshot),
    }),
    event: (snapshot, outcome) => ({ snapshot, outcome }),
    events: options.events,
  });
}
