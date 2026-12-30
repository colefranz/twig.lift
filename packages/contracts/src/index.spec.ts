import { describe, expect, it } from 'vitest';
import {
  STORAGE_SNAPSHOT_VERSION,
  normalizeExerciseName,
  storageSnapshotSchema,
  workoutColorFromName,
} from './index.js';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000001';
const SESSION_ID = '00000000-0000-4000-8000-000000000002';
const SECOND_SESSION_ID = '00000000-0000-4000-8000-000000000003';
const EXERCISE_ENTRY_ID = '00000000-0000-4000-8000-000000000004';
const SECOND_EXERCISE_ENTRY_ID = '00000000-0000-4000-8000-000000000005';
const SET_ID = '00000000-0000-4000-8000-000000000006';
const SECOND_SET_ID = '00000000-0000-4000-8000-000000000007';

const exercise = {
  id: 'barbell-bench-press',
  name: 'Barbell Bench Press',
  nameKey: normalizeExerciseName('Barbell Bench Press'),
  isCustom: false,
  trackingType: 'weight_reps' as const,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

const template = {
  id: TEMPLATE_ID,
  name: 'Push day',
  color: 'rose' as const,
  exerciseIds: ['barbell-bench-press'],
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  deletedAt: null,
};

function activeSession(id: string, exerciseEntryId: string, setId: string) {
  return {
    id,
    templateId: TEMPLATE_ID,
    name: 'Push day',
    color: 'rose' as const,
    status: 'active' as const,
    startedAt: TIMESTAMP,
    completedAt: null,
    deletedAt: null,
    updatedAt: TIMESTAMP,
    exercises: [
      {
        id: exerciseEntryId,
        exerciseId: 'barbell-bench-press',
        trackingType: 'weight_reps',
        sets: [
          {
            id: setId,
            weight: null,
            reps: null,
            duration: null,
            parentSetId: null,
          },
        ],
      },
    ],
  };
}

function makeSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-01-02T00:00:00.000Z',
    exercises: [exercise],
    workoutTemplates: [template],
    workoutSessions: [activeSession(SESSION_ID, EXERCISE_ENTRY_ID, SET_ID)],
    ...overrides,
  };
}

describe('storageSnapshotSchema', () => {
  it('accepts a versioned snapshot with gym records', () => {
    const snapshot = makeSnapshot();

    expect(storageSnapshotSchema.parse(snapshot)).toEqual(snapshot);
  });

  it('strips unknown top-level, record, and nested fields', () => {
    const snapshot = makeSnapshot();
    const parsed = storageSnapshotSchema.parse({
      ...snapshot,
      ignoredTopLevel: true,
      exercises: [{ ...exercise, ignoredExercise: true }],
      workoutTemplates: [{ ...template, ignoredTemplate: true }],
      workoutSessions: [
        {
          ...snapshot.workoutSessions[0]!,
          ignoredSession: true,
          exercises: [
            {
              ...snapshot.workoutSessions[0]!.exercises[0]!,
              ignoredExerciseEntry: true,
              sets: [
                {
                  ...snapshot.workoutSessions[0]!.exercises[0]!.sets[0]!,
                  ignoredSet: true,
                },
              ],
            },
          ],
        },
      ],
    });

    expect(parsed).toEqual(snapshot);
  });

  it('defaults legacy missing tracking and duration fields', () => {
    const snapshot = makeSnapshot();
    const legacy = {
      ...snapshot,
      exercises: [
        {
          ...exercise,
          trackingType: undefined,
        },
      ],
      workoutTemplates: [{ ...template, color: undefined }],
      workoutSessions: [
        {
          ...snapshot.workoutSessions[0]!,
          color: undefined,
          deletedAt: undefined,
          exercises: snapshot.workoutSessions[0]!.exercises.map(
            (sessionExercise) => ({
              ...sessionExercise,
              trackingType: undefined,
              sets: sessionExercise.sets.map((set) => ({
                ...set,
                duration: undefined,
              })),
            }),
          ),
        },
      ],
    };

    const parsed = storageSnapshotSchema.parse(legacy);
    expect(parsed.exercises[0]!.trackingType).toBe('weight_reps');
    expect(parsed.workoutSessions[0]!.exercises[0]!.trackingType).toBe(
      'weight_reps',
    );
    expect(
      parsed.workoutSessions[0]!.exercises[0]!.sets[0]!.duration,
    ).toBeNull();
    expect(parsed.workoutTemplates[0]!.color).toBe(
      workoutColorFromName('Push day'),
    );
    expect(parsed.workoutSessions[0]!.color).toBe(
      workoutColorFromName('Push day'),
    );
    expect(parsed.workoutSessions[0]!.deletedAt).toBeNull();
  });

  it('rejects unsupported versions and legacy item snapshots', () => {
    expect(() =>
      storageSnapshotSchema.parse(
        makeSnapshot({ version: STORAGE_SNAPSHOT_VERSION + 1 }),
      ),
    ).toThrow();
    expect(() =>
      storageSnapshotSchema.parse({
        version: STORAGE_SNAPSHOT_VERSION,
        exportedAt: '2026-01-02T00:00:00.000Z',
        items: [],
      }),
    ).toThrow();
  });

  it('rejects snapshots that violate gym invariants', () => {
    expect(() =>
      storageSnapshotSchema.parse(
        makeSnapshot({
          exercises: [
            exercise,
            {
              ...exercise,
              id: 'second-bench',
              name: ' barbell   BENCH press ',
              nameKey: normalizeExerciseName(' barbell   BENCH press '),
            },
          ],
        }),
      ),
    ).toThrow();

    expect(() =>
      storageSnapshotSchema.parse(
        makeSnapshot({
          workoutTemplates: [{ ...template, exerciseIds: ['missing'] }],
        }),
      ),
    ).toThrow();

    expect(() =>
      storageSnapshotSchema.parse(
        makeSnapshot({
          workoutSessions: [
            activeSession(SESSION_ID, EXERCISE_ENTRY_ID, SET_ID),
            activeSession(
              SECOND_SESSION_ID,
              SECOND_EXERCISE_ENTRY_ID,
              SECOND_SET_ID,
            ),
          ],
        }),
      ),
    ).toThrow();
  });
});
