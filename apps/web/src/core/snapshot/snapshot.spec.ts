import {
  STORAGE_SNAPSHOT_VERSION,
  normalizeExerciseName,
  type ExerciseRecord,
  type SessionSet,
  type StorageSnapshot,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@branz/contracts';
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SnapshotContents, Storage, StorageWriteEvent } from '../storage';
import {
  createAppDatabase,
  type AppDatabaseOptions,
} from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import {
  EMPTY_SNAPSHOT_WARNING,
  FUTURE_SNAPSHOT_ERROR,
  InvalidSnapshotError,
  NO_ACTIVE_WORKOUTS_WARNING,
  createSnapshotService,
  normalizeSnapshot,
  reconcileSnapshots,
  snapshotsEqual,
  validateSnapshot,
  type SnapshotAppliedEvent,
} from './snapshot';

const TIMESTAMP = '2026-12-01T09:00:00.000Z';
const EXPORTED_AT = '2026-12-01T09:30:00.000Z';
const LATER = '2026-12-01T09:45:00.000Z';
const FUTURE = '2030-01-01T00:00:00.000Z';

const EX_A = 'ex-a';
const EX_B = 'ex-b';
const EX_C = 'ex-c';

const T1 = '00000000-0000-4000-8000-000000000101';
const T2 = '00000000-0000-4000-8000-000000000102';
const T3 = '00000000-0000-4000-8000-000000000103';
const T4 = '00000000-0000-4000-8000-000000000104';

const S1 = '00000000-0000-4000-8000-000000000201';
const S2 = '00000000-0000-4000-8000-000000000202';
const S3 = '00000000-0000-4000-8000-000000000203';

const SE1 = '00000000-0000-4000-8000-000000000301';
const SE2 = '00000000-0000-4000-8000-000000000302';
const SE3 = '00000000-0000-4000-8000-000000000303';

const SET1 = '00000000-0000-4000-8000-000000000401';
const SET2 = '00000000-0000-4000-8000-000000000402';
const SET3 = '00000000-0000-4000-8000-000000000403';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function deterministicOptions(): AppDatabaseOptions {
  const base = Date.parse('2026-12-01T10:00:00.000Z');
  let sequence = 0;
  return {
    now: () => new Date(base),
    createId: () =>
      `00000000-0000-4000-8000-${(++sequence).toString().padStart(12, '0')}`,
  };
}

function trackStorage(): { storage: Storage; events: StorageWriteEvent[] } {
  const name = `twig-lift-snapshot-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({
    ...deterministicOptions(),
    databaseName: name,
  });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return { storage, events };
}

function exercise(
  id: string,
  overrides: Partial<ExerciseRecord> = {},
): ExerciseRecord {
  const name = overrides.name ?? `Exercise ${id}`;
  return {
    id,
    name,
    nameKey: normalizeExerciseName(name),
    isCustom: false,
    trackingType: 'weight_reps',
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    ...overrides,
  };
}

function template(
  id: string,
  exerciseIds: string[],
  overrides: Partial<WorkoutTemplate> = {},
): WorkoutTemplate {
  return {
    id,
    name: `Template ${id.slice(-3)}`,
    color: 'rose',
    exerciseIds,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
    ...overrides,
  };
}

function placeholderSet(id: string): SessionSet {
  return {
    id,
    weight: null,
    reps: null,
    duration: null,
    parentSetId: null,
  };
}

function workingSet(
  id: string,
  overrides: Partial<SessionSet> = {},
): SessionSet {
  return {
    id,
    weight: 100,
    reps: 5,
    duration: null,
    parentSetId: null,
    ...overrides,
  };
}

function activeSession(
  id: string,
  exerciseEntryId: string,
  setId: string,
  exerciseId = EX_A,
  overrides: Partial<WorkoutSession> = {},
): WorkoutSession {
  return {
    id,
    templateId: T1,
    name: 'Active workout',
    color: 'rose',
    status: 'active',
    startedAt: TIMESTAMP,
    completedAt: null,
    deletedAt: null,
    updatedAt: TIMESTAMP,
    exercises: [
      {
        id: exerciseEntryId,
        exerciseId,
        trackingType: 'weight_reps',
        sets: [placeholderSet(setId)],
      },
    ],
    ...overrides,
  };
}

function completedSession(
  id: string,
  exerciseEntryId: string,
  setId: string,
  exerciseId = EX_A,
  overrides: Partial<WorkoutSession> = {},
): WorkoutSession {
  return {
    id,
    templateId: null,
    name: 'Completed workout',
    color: 'rose',
    status: 'completed',
    startedAt: TIMESTAMP,
    completedAt: LATER,
    deletedAt: null,
    updatedAt: LATER,
    exercises: [
      {
        id: exerciseEntryId,
        exerciseId,
        trackingType: 'weight_reps',
        sets: [workingSet(setId)],
      },
    ],
    ...overrides,
  };
}

function makeSnapshot(
  contents: {
    exercises?: ExerciseRecord[];
    workoutTemplates?: WorkoutTemplate[];
    workoutSessions?: WorkoutSession[];
  } = {},
  exportedAt = EXPORTED_AT,
): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt,
    exercises: contents.exercises ?? [],
    workoutTemplates: contents.workoutTemplates ?? [],
    workoutSessions: contents.workoutSessions ?? [],
  };
}

function contentsOf(snapshot: StorageSnapshot) {
  return {
    exercises: snapshot.exercises,
    workoutTemplates: snapshot.workoutTemplates,
    workoutSessions: snapshot.workoutSessions,
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('snapshot service', () => {
  it('exports a normalized snapshot stamped from the clock', async () => {
    const { storage } = trackStorage();
    const exA = exercise(EX_A);
    const exB = exercise(EX_B, { updatedAt: LATER });
    const tpl = template(T1, [EX_B, EX_A], { updatedAt: LATER });
    const session = activeSession(S1, SE1, SET1, EX_A, {
      startedAt: LATER,
      updatedAt: LATER,
    });
    await storage.gym.write(async (writer) => {
      await writer.exercises.put(exB);
      await writer.exercises.put(exA);
      await writer.workoutTemplates.put(tpl);
      await writer.workoutSessions.put(session);
    });
    const service = createSnapshotService(storage);

    const exported = await service.exportLocal();
    const again = await service.exportLocal();

    expect(exported).toEqual({
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: '2026-12-01T10:00:00.000Z',
      exercises: [exA, exB],
      workoutTemplates: [tpl],
      workoutSessions: [session],
    });
    expect(again.exportedAt).toBe('2026-12-01T10:00:00.001Z');
  });

  it('rejects malformed and wrong-version snapshots and strips unknown fields', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const valid = makeSnapshot({ exercises: [exercise(EX_A)] });

    expect(service.validate(valid)).toEqual(valid);
    expect(() => service.validate({})).toThrow(InvalidSnapshotError);
    expect(() =>
      service.validate({ ...valid, version: STORAGE_SNAPSHOT_VERSION + 1 }),
    ).toThrow(InvalidSnapshotError);
    expect(() =>
      service.validate({
        ...valid,
        exercises: [{ ...exercise(EX_A), updatedAt: 'yesterday' }],
      }),
    ).toThrow(InvalidSnapshotError);
    expect(() =>
      service.validate({
        version: STORAGE_SNAPSHOT_VERSION,
        exportedAt: EXPORTED_AT,
      }),
    ).toThrow(InvalidSnapshotError);

    const parsed = service.validate({
      ...valid,
      ignoredTopLevel: true,
      exercises: [{ ...exercise(EX_A), ignoredExercise: true }],
    });

    expect(parsed).toEqual(valid);
    expect(parsed).not.toHaveProperty('ignoredTopLevel');
    expect(parsed.exercises[0]).not.toHaveProperty('ignoredExercise');
  });

  it('rejects snapshots violating gym invariants', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);

    expect(() =>
      service.validate(
        makeSnapshot({
          exercises: [
            exercise(EX_A, { name: 'Bench Press' }),
            exercise(EX_B, { name: 'bench   press' }),
          ],
        }),
      ),
    ).toThrow(InvalidSnapshotError);

    expect(() =>
      service.validate(
        makeSnapshot({
          exercises: [exercise(EX_A)],
          workoutTemplates: [template(T1, ['missing'])],
        }),
      ),
    ).toThrow(InvalidSnapshotError);

    expect(() =>
      service.validate(
        makeSnapshot({ exercises: [exercise(EX_A), exercise(EX_A)] }),
      ),
    ).toThrow(InvalidSnapshotError);

    expect(() =>
      service.validate(
        makeSnapshot({
          exercises: [exercise(EX_A)],
          workoutSessions: [
            activeSession(S1, SE1, SET1),
            activeSession(S2, SE2, SET2),
          ],
        }),
      ),
    ).toThrow(InvalidSnapshotError);
  });

  it('normalizes ordering and dedupes by newest, tombstone, then canonical JSON', () => {
    const older = exercise(EX_A, {
      name: 'Older',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const newer = exercise(EX_A, { name: 'Newer', updatedAt: LATER });
    const other = exercise(EX_B);

    expect(
      normalizeSnapshot(makeSnapshot({ exercises: [other, older, newer] }))
        .exercises,
    ).toEqual([newer, other]);

    const live = template(T1, [EX_B, EX_A], { name: 'Live' });
    const deleted = template(T1, [EX_B, EX_A], {
      name: 'Deleted',
      deletedAt: TIMESTAMP,
    });

    expect(
      normalizeSnapshot(makeSnapshot({ workoutTemplates: [live, deleted] }))
        .workoutTemplates,
    ).toEqual([deleted]);
    expect(
      normalizeSnapshot(makeSnapshot({ workoutTemplates: [deleted, live] }))
        .workoutTemplates,
    ).toEqual([deleted]);

    const orderedTemplate = template(T1, [EX_B, EX_A]);
    expect(
      normalizeSnapshot(makeSnapshot({ workoutTemplates: [orderedTemplate] }))
        .workoutTemplates[0]!.exerciseIds,
    ).toEqual([EX_B, EX_A]);

    const working = workingSet(SET1);
    const drop = workingSet(SET2, {
      weight: 80,
      reps: 8,
      parentSetId: SET1,
    });
    const oldSession = completedSession(S1, SE1, SET1, EX_A, {
      name: 'Old session',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const newSession = completedSession(S1, SE1, SET1, EX_A, {
      name: 'New session',
      updatedAt: LATER,
    });
    const orderedSession = completedSession(S2, SE2, SET1, EX_A, {
      exercises: [
        {
          id: SE2,
          exerciseId: EX_A,
          trackingType: 'weight_reps',
          sets: [working, drop],
        },
      ],
    });

    const normalizedSessions = normalizeSnapshot(
      makeSnapshot({
        workoutSessions: [orderedSession, oldSession, newSession],
      }),
    ).workoutSessions;

    expect(normalizedSessions).toEqual([newSession, orderedSession]);
    expect(
      normalizedSessions[1]!.exercises[0]!.sets.map((set) => set.id),
    ).toEqual([SET1, SET2]);

    const alpha = exercise(EX_A, { name: 'Alpha' });
    const zeta = exercise(EX_A, { name: 'Zeta' });

    expect(
      normalizeSnapshot(makeSnapshot({ exercises: [alpha, zeta] })).exercises,
    ).toEqual([zeta]);
    expect(
      normalizeSnapshot(makeSnapshot({ exercises: [zeta, alpha] })).exercises,
    ).toEqual([zeta]);
  });

  it('compares snapshots ignoring order, exportedAt, and unknown fields', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const left = makeSnapshot(
      { exercises: [exercise(EX_A), exercise(EX_B)] },
      '2026-12-01T09:00:00.000Z',
    );
    const right = makeSnapshot(
      { exercises: [exercise(EX_B), exercise(EX_A)] },
      '2030-01-01T00:00:00.000Z',
    );

    expect(snapshotsEqual(left, right)).toBe(true);
    expect(service.equal(left, right)).toBe(true);
    expect(
      snapshotsEqual(left, {
        ...left,
        ignoredSecret: 'secret',
      } as StorageSnapshot),
    ).toBe(true);
    expect(
      snapshotsEqual(left, {
        ...left,
        version: STORAGE_SNAPSHOT_VERSION + 1,
      } as StorageSnapshot),
    ).toBe(false);
    expect(
      snapshotsEqual(
        left,
        makeSnapshot({
          exercises: [exercise(EX_A, { name: 'Changed' }), exercise(EX_B)],
        }),
      ),
    ).toBe(false);
    expect(
      snapshotsEqual(
        left,
        makeSnapshot({
          exercises: [exercise(EX_A), exercise(EX_B)],
          workoutTemplates: [template(T1, [EX_A])],
        }),
      ),
    ).toBe(false);

    const ordered = makeSnapshot({
      exercises: [exercise(EX_A), exercise(EX_B)],
      workoutTemplates: [template(T1, [EX_A, EX_B])],
    });
    const reordered = makeSnapshot({
      exercises: [exercise(EX_A), exercise(EX_B)],
      workoutTemplates: [template(T1, [EX_B, EX_A])],
    });
    expect(snapshotsEqual(ordered, reordered)).toBe(false);
  });

  it('reconciles unions by id with newest, tombstone, and deterministic tiebreaks', () => {
    const localOlder = exercise(EX_A, {
      name: 'Local older',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const incomingNewer = exercise(EX_A, {
      name: 'Incoming newer',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const localOnly = exercise(EX_B, { name: 'Local only' });
    const incomingOnly = exercise(EX_C, { name: 'Incoming only' });

    expect(
      reconcileSnapshots(
        makeSnapshot({ exercises: [localOlder, localOnly] }),
        makeSnapshot({ exercises: [incomingNewer, incomingOnly] }),
      ).exercises,
    ).toEqual([incomingNewer, localOnly, incomingOnly]);

    const live = template(T1, [EX_A], { name: 'Live' });
    const deleted = template(T1, [EX_A], {
      name: 'Deleted',
      deletedAt: TIMESTAMP,
    });

    expect(
      reconcileSnapshots(
        makeSnapshot({ workoutTemplates: [live] }),
        makeSnapshot({ workoutTemplates: [deleted] }),
      ).workoutTemplates,
    ).toEqual([deleted]);
    expect(
      reconcileSnapshots(
        makeSnapshot({ workoutTemplates: [deleted] }),
        makeSnapshot({ workoutTemplates: [live] }),
      ).workoutTemplates,
    ).toEqual([deleted]);

    const alpha = exercise(EX_A, { name: 'Alpha' });
    const zeta = exercise(EX_A, { name: 'Zeta' });

    expect(
      reconcileSnapshots(
        makeSnapshot({ exercises: [alpha] }),
        makeSnapshot({ exercises: [zeta] }),
      ).exercises,
    ).toEqual([zeta]);
    expect(
      reconcileSnapshots(
        makeSnapshot({ exercises: [zeta] }),
        makeSnapshot({ exercises: [alpha] }),
      ).exercises,
    ).toEqual([zeta]);

    const localLive = template(T1, [EX_A], {
      name: 'Local live',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const incomingTombstone = template(T1, [EX_A], {
      name: 'Incoming deleted',
      updatedAt: '2026-12-01T11:00:00.000Z',
      deletedAt: '2026-12-01T11:00:00.000Z',
    });

    expect(
      reconcileSnapshots(
        makeSnapshot({ workoutTemplates: [localLive] }),
        makeSnapshot({ workoutTemplates: [incomingTombstone] }),
      ).workoutTemplates,
    ).toEqual([incomingTombstone]);

    const localLiveNewer = template(T1, [EX_A], {
      name: 'Local live newer',
      updatedAt: '2026-12-01T11:00:00.000Z',
    });
    const incomingTombstoneOlder = template(T1, [EX_A], {
      name: 'Incoming tombstone older',
      updatedAt: '2026-12-01T10:00:00.000Z',
      deletedAt: '2026-12-01T10:00:00.000Z',
    });

    expect(
      reconcileSnapshots(
        makeSnapshot({ workoutTemplates: [localLiveNewer] }),
        makeSnapshot({ workoutTemplates: [incomingTombstoneOlder] }),
      ).workoutTemplates,
    ).toEqual([localLiveNewer]);
    expect(
      reconcileSnapshots(
        makeSnapshot({ workoutTemplates: [incomingTombstoneOlder] }),
        makeSnapshot({ workoutTemplates: [localLiveNewer] }),
      ).workoutTemplates,
    ).toEqual([localLiveNewer]);
  });

  it('reconcile retains only the most recently started active session', () => {
    const activeOlder = activeSession(S1, SE1, SET1, EX_A, {
      startedAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const activeNewer = activeSession(S2, SE2, SET2, EX_A, {
      startedAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const completed = completedSession(S3, SE3, SET3, EX_A);

    const local = makeSnapshot({
      workoutSessions: [activeOlder, completed],
    });
    const incoming = makeSnapshot({ workoutSessions: [activeNewer] });

    expect(reconcileSnapshots(local, incoming).workoutSessions).toEqual([
      activeNewer,
      completed,
    ]);
    expect(reconcileSnapshots(incoming, local).workoutSessions).toEqual([
      activeNewer,
      completed,
    ]);
  });

  it('reconciles exportedAt to the later timestamp deterministically', () => {
    const earlier = makeSnapshot(
      { exercises: [exercise(EX_A)] },
      '2026-12-01T09:30:00.000Z',
    );
    const later = makeSnapshot(
      { exercises: [exercise(EX_B)] },
      '2026-12-01T10:30:00.000Z',
    );

    expect(reconcileSnapshots(earlier, later).exportedAt).toBe(
      later.exportedAt,
    );
    expect(reconcileSnapshots(later, earlier).exportedAt).toBe(
      later.exportedAt,
    );
  });

  it('applies key policy by transport capability without mutating', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const base = makeSnapshot({ exercises: [exercise(EX_A)] });
    const withSecrets = {
      ...base,
      apiKey: 'top-secret',
      exercises: [{ ...base.exercises[0]!, apiKey: 'exercise-secret' }],
    } as unknown as StorageSnapshot;

    expect(
      service.keyPolicy.forTransport(withSecrets, { carriesSecrets: true }),
    ).toBe(withSecrets);

    const stripped = service.keyPolicy.forTransport(withSecrets, {
      carriesSecrets: false,
    });

    expect(stripped).not.toBe(withSecrets);
    expect(stripped).toEqual(base);
    expect(stripped).not.toHaveProperty('apiKey');
    expect(stripped.exercises[0]).not.toHaveProperty('apiKey');
    expect(withSecrets).toHaveProperty('apiKey', 'top-secret');
    expect(withSecrets.exercises[0]).toHaveProperty(
      'apiKey',
      'exercise-secret',
    );

    expect(() =>
      service.keyPolicy.forTransport(
        { ...base, version: STORAGE_SNAPSHOT_VERSION + 1 } as StorageSnapshot,
        { carriesSecrets: false },
      ),
    ).toThrow(InvalidSnapshotError);
  });

  it('keeps workout colors when projecting for transport', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const snapshot = makeSnapshot({
      exercises: [exercise(EX_A)],
      workoutTemplates: [template(T1, [EX_A], { color: 'violet' })],
      workoutSessions: [
        completedSession(S1, SE1, SET1, EX_A, { color: 'teal' }),
      ],
    });

    const projected = service.keyPolicy.forTransport(snapshot, {
      carriesSecrets: false,
    });

    expect(projected.workoutTemplates[0]!.color).toBe('violet');
    expect(projected.workoutSessions[0]!.color).toBe('teal');
  });

  it('keeps session tombstones in transport, counts, and sync', async () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const live = completedSession(S1, SE1, SET1, EX_A);
    const tombstone = completedSession(S2, SE2, SET2, EX_A, {
      deletedAt: LATER,
    });
    const deletedOnly = makeSnapshot({
      exercises: [exercise(EX_A)],
      workoutSessions: [tombstone],
    });

    const projected = service.keyPolicy.forTransport(deletedOnly, {
      carriesSecrets: false,
    });
    expect(projected.workoutSessions[0]!.deletedAt).toBe(LATER);

    const staged = await service.stage(
      makeSnapshot({
        exercises: [exercise(EX_A)],
        workoutSessions: [live, tombstone],
      }),
    );
    expect(staged.counts.completedSessions).toBe(1);
    expect(staged.changes.tombstones).toBe(1);
    expect(staged.warnings).toEqual([]);

    const tombstonesOnly = await service.stage(deletedOnly);
    expect(tombstonesOnly.warnings).toEqual([NO_ACTIVE_WORKOUTS_WARNING]);

    const sameIdDeleted = completedSession(S1, SE1, SET1, EX_A, {
      deletedAt: LATER,
    });
    const reconciled = reconcileSnapshots(
      makeSnapshot({
        exercises: [exercise(EX_A)],
        workoutSessions: [live],
      }),
      makeSnapshot({
        exercises: [exercise(EX_A)],
        workoutSessions: [sameIdDeleted],
      }),
    );
    expect(reconciled.workoutSessions).toEqual([sameIdDeleted]);
  });

  it('stages a replace preview with counts, local counts, changes, and warnings', async () => {
    const { storage, events } = trackStorage();
    const exerciseA = exercise(EX_A);
    const updatedExerciseA = exercise(EX_A, { updatedAt: LATER });
    const customC = exercise(EX_C, { name: 'Custom Exercise', isCustom: true });
    const shared = template(T1, [EX_A], { name: 'Shared' });
    const localOnly = template(T4, [EX_A], { name: 'Local only' });
    const added = template(T2, [EX_C], { name: 'Added' });
    const tombstone = template(T3, [EX_A], {
      name: 'Tombstone',
      deletedAt: TIMESTAMP,
    });
    const active = activeSession(S1, SE1, SET1, EX_A);
    const completed = completedSession(S2, SE2, SET2, EX_C);
    await storage.gym.write(async (writer) => {
      await writer.exercises.put(exerciseA);
      await writer.workoutTemplates.put(shared);
      await writer.workoutTemplates.put(localOnly);
      await writer.workoutSessions.put(active);
    });
    events.length = 0;
    const service = createSnapshotService(storage);
    const incoming = makeSnapshot({
      exercises: [customC, updatedExerciseA],
      workoutTemplates: [tombstone, shared, added],
      workoutSessions: [completed, active],
    });

    const staged = await service.stage(incoming);

    expect(staged.snapshot).toEqual(
      makeSnapshot({
        exercises: [updatedExerciseA, customC],
        workoutTemplates: [shared, added, tombstone],
        workoutSessions: [active, completed],
      }),
    );
    expect(staged.counts).toEqual({
      exercises: 2,
      customExercises: 1,
      templates: 2,
      activeSessions: 1,
      completedSessions: 1,
    });
    expect(staged.localCounts).toEqual({
      exercises: 1,
      customExercises: 0,
      templates: 2,
      activeSessions: 1,
      completedSessions: 0,
    });
    expect(staged.changes).toEqual({
      added: 4,
      updated: 1,
      unchanged: 2,
      removed: 1,
      tombstones: 1,
    });
    expect(staged.warnings).toEqual([]);
    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [exerciseA],
      workoutTemplates: [shared, localOnly],
      workoutSessions: [active],
    });
    expect(events).toEqual([]);

    const empty = await service.stage(makeSnapshot());

    expect(empty.snapshot).toEqual(makeSnapshot());
    expect(empty.counts).toEqual({
      exercises: 0,
      customExercises: 0,
      templates: 0,
      activeSessions: 0,
      completedSessions: 0,
    });
    expect(empty.localCounts).toEqual({
      exercises: 1,
      customExercises: 0,
      templates: 2,
      activeSessions: 1,
      completedSessions: 0,
    });
    expect(empty.changes).toEqual({
      added: 0,
      updated: 0,
      unchanged: 0,
      removed: 4,
      tombstones: 0,
    });
    expect(empty.warnings).toEqual([EMPTY_SNAPSHOT_WARNING]);

    const tombstonesOnly = await service.stage(
      makeSnapshot({
        exercises: [exerciseA],
        workoutTemplates: [tombstone],
      }),
    );

    expect(tombstonesOnly.warnings).toEqual([NO_ACTIVE_WORKOUTS_WARNING]);

    const exercisesOnly = await service.stage(
      makeSnapshot({ exercises: [exerciseA] }),
    );
    expect(exercisesOnly.warnings).toEqual([NO_ACTIVE_WORKOUTS_WARNING]);

    await expect(service.stage({})).rejects.toBeInstanceOf(
      InvalidSnapshotError,
    );
  });

  it('applies a normalized snapshot with remote origin and emits once after commit', async () => {
    const { storage, events } = trackStorage();
    const exerciseA = exercise(EX_A);
    const customC = exercise(EX_C, { name: 'Custom Apply', isCustom: true });
    const shared = template(T1, [EX_A]);
    const completedA = completedSession(S1, SE1, SET1, EX_A);
    const completedC = completedSession(S2, SE2, SET2, EX_C);
    await storage.gym.exercises.write((writer) => writer.put(exerciseA));
    events.length = 0;
    const service = createSnapshotService(storage);
    const incoming = makeSnapshot({
      exercises: [customC, exerciseA],
      workoutTemplates: [shared],
      workoutSessions: [completedC, completedA],
    });
    const expected = makeSnapshot({
      exercises: [exerciseA, customC],
      workoutTemplates: [shared],
      workoutSessions: [completedA, completedC],
    });
    const expectedOutcome = {
      counts: {
        exercises: 2,
        customExercises: 1,
        templates: 1,
        activeSessions: 0,
        completedSessions: 2,
      },
    };
    const applied: SnapshotAppliedEvent[] = [];
    let observedWhileListening: SnapshotContents | null = null;
    const unsubscribe = service.subscribe(async (event) => {
      observedWhileListening = await storage.snapshot.readAll();
      applied.push(event);
    });

    const outcome = await service.apply(incoming);

    expect(outcome).toEqual(expectedOutcome);
    expect(events).toEqual([
      {
        stores: ['exercises', 'workoutTemplates', 'workoutSessions'],
        origin: 'remote',
      },
    ]);
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({
      snapshot: expected,
      outcome: expectedOutcome,
    });
    expect(observedWhileListening).toEqual(contentsOf(expected));
    expect(await storage.snapshot.readAll()).toEqual(contentsOf(expected));

    unsubscribe();
    await service.apply(makeSnapshot({ exercises: [exerciseA] }));

    expect(applied).toHaveLength(1);
    expect(events).toHaveLength(2);
    expect(events[1]?.origin).toBe('remote');
  });

  it('isolates listener failures so apply resolves, commits, and runs later listeners', async () => {
    const { storage, events } = trackStorage();
    const service = createSnapshotService(storage);
    const throwing = vi.fn(() => {
      throw new Error('subscriber failed');
    });
    const sibling = vi.fn();
    service.subscribe(throwing);
    service.subscribe(sibling);
    const incoming = makeSnapshot({ exercises: [exercise(EX_A)] });

    await expect(service.apply(incoming)).resolves.toEqual({
      counts: {
        exercises: 1,
        customExercises: 0,
        templates: 0,
        activeSessions: 0,
        completedSessions: 0,
      },
    });

    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledWith({
      snapshot: incoming,
      outcome: {
        counts: {
          exercises: 1,
          customExercises: 0,
          templates: 0,
          activeSessions: 0,
          completedSessions: 0,
        },
      },
    });
    expect(events).toEqual([
      {
        stores: ['exercises', 'workoutTemplates', 'workoutSessions'],
        origin: 'remote',
      },
    ]);
    expect(await storage.snapshot.readAll()).toEqual(contentsOf(incoming));
  });

  it('rejects future-dated record timestamps and preserves local data', async () => {
    const { storage, events } = trackStorage();
    const existing = exercise(EX_B, { name: 'Existing' });
    await storage.gym.exercises.write((writer) => writer.put(existing));
    events.length = 0;
    const service = createSnapshotService(storage);
    const applied: SnapshotAppliedEvent[] = [];
    service.subscribe((event) => {
      applied.push(event);
    });

    const baseExercise = exercise(EX_A);
    const futureCases = [
      makeSnapshot({
        exercises: [exercise(EX_A, { updatedAt: FUTURE })],
      }),
      makeSnapshot({
        exercises: [exercise(EX_A, { createdAt: FUTURE })],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutTemplates: [template(T1, [EX_A], { updatedAt: FUTURE })],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutTemplates: [template(T1, [EX_A], { createdAt: FUTURE })],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutTemplates: [template(T1, [EX_A], { deletedAt: FUTURE })],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutSessions: [
          activeSession(S1, SE1, SET1, EX_A, { startedAt: FUTURE }),
        ],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutSessions: [
          activeSession(S1, SE1, SET1, EX_A, { updatedAt: FUTURE }),
        ],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutSessions: [
          completedSession(S1, SE1, SET1, EX_A, { completedAt: FUTURE }),
        ],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutSessions: [
          completedSession(S1, SE1, SET1, EX_A, { updatedAt: FUTURE }),
        ],
      }),
      makeSnapshot({
        exercises: [baseExercise],
        workoutSessions: [
          completedSession(S1, SE1, SET1, EX_A, { deletedAt: FUTURE }),
        ],
      }),
    ];

    for (const candidate of futureCases) {
      expect(() => service.validate(candidate)).toThrow(FUTURE_SNAPSHOT_ERROR);
      expect(() => service.normalize(candidate)).toThrow(FUTURE_SNAPSHOT_ERROR);
      await expect(service.stage(candidate)).rejects.toThrow(
        FUTURE_SNAPSHOT_ERROR,
      );
      await expect(service.apply(candidate)).rejects.toBeInstanceOf(
        InvalidSnapshotError,
      );
    }

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [existing],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);

    const futureCandidate = futureCases[0]!;
    expect(validateSnapshot(futureCandidate).exercises).toEqual(
      futureCandidate.exercises,
    );
    expect(() =>
      validateSnapshot(futureCandidate, {
        now: new Date('2026-12-01T10:00:00.000Z'),
      }),
    ).toThrow(FUTURE_SNAPSHOT_ERROR);

    const futureExportedAt = makeSnapshot(
      { exercises: [baseExercise] },
      FUTURE,
    );
    await expect(service.stage(futureExportedAt)).resolves.toMatchObject({
      counts: { exercises: 1 },
    });
  });

  it('re-imports a just-exported local snapshot within the same clock tick', async () => {
    const { storage } = trackStorage();
    const exerciseTimestamp = storage.clock.nextTimestamp();
    const freshExercise = exercise('fresh', {
      name: 'Fresh',
      createdAt: exerciseTimestamp,
      updatedAt: exerciseTimestamp,
    });
    const templateTimestamp = storage.clock.nextTimestamp();
    const freshTemplate = template(T1, ['fresh'], {
      createdAt: templateTimestamp,
      updatedAt: templateTimestamp,
    });
    await storage.gym.write(async (writer) => {
      await writer.exercises.put(freshExercise);
      await writer.workoutTemplates.put(freshTemplate);
    });
    const service = createSnapshotService(storage);
    const exported = await service.exportLocal();

    expect(exported.exercises).toEqual([freshExercise]);
    expect(exported.workoutTemplates).toEqual([freshTemplate]);
    expect(service.validate(exported)).toEqual(exported);
    await expect(service.stage(exported)).resolves.toMatchObject({
      counts: {
        exercises: 1,
        customExercises: 0,
        templates: 1,
        activeSessions: 0,
        completedSessions: 0,
      },
      warnings: [],
    });
    await expect(service.apply(exported)).resolves.toEqual({
      counts: {
        exercises: 1,
        customExercises: 0,
        templates: 1,
        activeSessions: 0,
        completedSessions: 0,
      },
    });
    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [freshExercise],
      workoutTemplates: [freshTemplate],
      workoutSessions: [],
    });

    expect(Date.parse(storage.clock.nextTimestamp())).toBeGreaterThan(
      Date.parse(freshTemplate.updatedAt),
    );
  });

  it('preserves local data and emits no event when apply is invalid or unwritable', async () => {
    const { storage, events } = trackStorage();
    const existing = exercise(EX_B, { name: 'Existing' });
    await storage.gym.exercises.write((writer) => writer.put(existing));
    events.length = 0;
    const service = createSnapshotService(storage);
    const applied: SnapshotAppliedEvent[] = [];
    service.subscribe((event) => {
      applied.push(event);
    });

    await expect(service.apply({ version: 99 })).rejects.toBeInstanceOf(
      InvalidSnapshotError,
    );
    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [existing],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);

    const replaceSpy = vi
      .spyOn(storage.snapshot, 'replaceAll')
      .mockRejectedValueOnce(new Error('write failed'));

    await expect(
      service.apply(makeSnapshot({ exercises: [exercise(EX_A)] })),
    ).rejects.toThrow('write failed');
    replaceSpy.mockRestore();

    expect(await storage.snapshot.readAll()).toEqual({
      exercises: [existing],
      workoutTemplates: [],
      workoutSessions: [],
    });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);
  });
});
