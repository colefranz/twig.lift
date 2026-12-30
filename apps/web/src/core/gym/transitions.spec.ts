import type {
  SessionSet,
  WorkoutSession,
  WorkoutTemplate,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { GymNotFoundError, GymValidationError } from './errors';
import { assertSessionInvariants } from './invariants';
import {
  addDropSet,
  addSessionExercise,
  finishSession,
  moveSessionExercise,
  removeSessionExercise,
  removeSessionSet,
  startSession,
  updateSessionExerciseTrackingType,
  updateSessionSet,
  type GymClock,
} from './transitions';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000100';
const EXERCISE_A = 'ex-a';
const EXERCISE_B = 'ex-b';
const EXERCISE_ID_SET = new Set([EXERCISE_A, EXERCISE_B]);

const SESSION_ID = '00000000-0000-4000-8000-000000002000';
const ENTRY_ID = '00000000-0000-4000-8000-000000002001';
const FINISH_SESSION_ID = '00000000-0000-4000-8000-000000004000';
const FINISH_ENTRY_ID = '00000000-0000-4000-8000-000000004001';
const FINISH_FILLED = '00000000-0000-4000-8000-000000004101';
const FINISH_EMPTY_DROP = '00000000-0000-4000-8000-000000004102';
const FINISH_LOGGED_DROP = '00000000-0000-4000-8000-000000004103';
const FINISH_EMPTY_WORKING = '00000000-0000-4000-8000-000000004104';
const FINISH_PARENT = '00000000-0000-4000-8000-000000004105';
const FINISH_PARENT_DROP = '00000000-0000-4000-8000-000000004106';
const FINISH_PLACEHOLDER = '00000000-0000-4000-8000-000000004107';

function createClock(): GymClock {
  let time = Date.parse(TIMESTAMP);
  let id = 0;
  return {
    nextTimestamp: () => new Date(time++).toISOString(),
    createId: () => `00000000-0000-4000-8000-${String(++id).padStart(12, '0')}`,
  };
}

function template(overrides: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return {
    id: TEMPLATE_ID,
    name: 'Push Day',
    color: 'rose',
    exerciseIds: [EXERCISE_A, EXERCISE_B],
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
    ...overrides,
  };
}

function set(
  id: string,
  weight: number | null,
  reps: number | null,
  parentSetId: string | null = null,
  duration: number | null = null,
): SessionSet {
  return { id, weight, reps, duration, parentSetId };
}

function activeSession(
  overrides: Partial<WorkoutSession> = {},
): WorkoutSession {
  return {
    id: SESSION_ID,
    templateId: TEMPLATE_ID,
    name: 'Push Day',
    color: 'rose',
    status: 'active',
    startedAt: TIMESTAMP,
    completedAt: null,
    deletedAt: null,
    updatedAt: TIMESTAMP,
    exercises: [
      {
        id: ENTRY_ID,
        exerciseId: EXERCISE_A,
        trackingType: 'weight_reps',
        sets: [set(FINISH_PLACEHOLDER, null, null)],
      },
    ],
    ...overrides,
  };
}

function finishFixture(): WorkoutSession {
  return activeSession({
    id: FINISH_SESSION_ID,
    exercises: [
      {
        id: FINISH_ENTRY_ID,
        exerciseId: EXERCISE_A,
        trackingType: 'weight_reps',
        sets: [
          set(FINISH_FILLED, 100, 5),
          set(FINISH_EMPTY_DROP, null, null, FINISH_FILLED),
          set(FINISH_LOGGED_DROP, 80, 8, FINISH_FILLED),
          set(FINISH_EMPTY_WORKING, null, null),
          set(FINISH_PARENT, null, null),
          set(FINISH_PARENT_DROP, 40, 10, FINISH_PARENT),
          set(FINISH_PLACEHOLDER, null, null),
        ],
      },
    ],
  });
}

describe('startSession', () => {
  it('creates an active snapshot with one placeholder per exercise', () => {
    const clock = createClock();
    const source = template();
    const session = startSession(source, clock);

    expect(session.templateId).toBe(source.id);
    expect(session.name).toBe('Push Day');
    expect(session.color).toBe('rose');
    expect(session.status).toBe('active');
    expect(session.completedAt).toBeNull();
    expect(session.startedAt).toBe(session.updatedAt);
    expect(session.exercises.map((entry) => entry.exerciseId)).toEqual([
      EXERCISE_A,
      EXERCISE_B,
    ]);
    expect(session.exercises.every((entry) => entry.sets.length === 1)).toBe(
      true,
    );
    const placeholders = session.exercises.map((entry) => entry.sets[0]!);
    for (const placeholder of placeholders) {
      expect(placeholder.weight).toBeNull();
      expect(placeholder.reps).toBeNull();
      expect(placeholder.parentSetId).toBeNull();
    }
    const placeholderIds = new Set(
      placeholders.map((placeholder) => placeholder.id),
    );
    expect(placeholderIds.size).toBe(2);
    assertSessionInvariants(session, EXERCISE_ID_SET);
  });

  it('copies exercise tracking types into session entries', () => {
    const clock = createClock();
    const session = startSession(
      template({ exerciseIds: [EXERCISE_A, EXERCISE_B] }),
      clock,
      new Map([
        [EXERCISE_A, 'reps_only'] as const,
        [EXERCISE_B, 'time'] as const,
      ]),
    );

    expect(session.exercises.map((entry) => entry.trackingType)).toEqual([
      'reps_only',
      'time',
    ]);
    expect(session.exercises.every((entry) => entry.sets.length === 1)).toBe(
      true,
    );
  });

  it('rejects deleted templates and templates without exercises', () => {
    const clock = createClock();

    expect(() =>
      startSession(template({ deletedAt: TIMESTAMP }), clock),
    ).toThrow(GymValidationError);
    expect(() => startSession(template({ exerciseIds: [] }), clock)).toThrow(
      GymValidationError,
    );
  });
});

describe('updateSessionSet', () => {
  it('appends the next placeholder only after both trailing values are filled', () => {
    const clock = createClock();
    const session = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const editedId = session.exercises[0]!.sets[0]!.id;

    const weightOnly = updateSessionSet(
      session,
      { setId: editedId, weight: 100 },
      clock,
    );
    expect(weightOnly.exercises[0]!.sets).toHaveLength(1);
    expect(weightOnly.exercises[0]!.sets[0]).toEqual({
      id: editedId,
      weight: 100,
      reps: null,
      duration: null,
      parentSetId: null,
    });
    assertSessionInvariants(weightOnly, EXERCISE_ID_SET);

    const filled = updateSessionSet(
      weightOnly,
      { setId: editedId, reps: 8 },
      clock,
    );
    const sets = filled.exercises[0]!.sets;

    expect(sets).toHaveLength(2);
    expect(sets[0]).toEqual({
      id: editedId,
      weight: 100,
      reps: 8,
      duration: null,
      parentSetId: null,
    });
    expect(sets[1]!.weight).toBeNull();
    expect(sets[1]!.reps).toBeNull();
    expect(sets[1]!.duration).toBeNull();
    expect(sets[1]!.id).not.toBe(editedId);
    expect(session.exercises[0]!.sets).toHaveLength(1);
    expect(filled.updatedAt > weightOnly.updatedAt).toBe(true);
    assertSessionInvariants(filled, EXERCISE_ID_SET);
  });

  it('applies weight and reps together in one transition', () => {
    const clock = createClock();
    const session = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const editedId = session.exercises[0]!.sets[0]!.id;

    const filled = updateSessionSet(
      session,
      { setId: editedId, weight: 100, reps: 8 },
      clock,
    );

    expect(filled.exercises[0]!.sets).toHaveLength(2);
    expect(filled.exercises[0]!.sets[0]).toMatchObject({
      id: editedId,
      weight: 100,
      reps: 8,
      parentSetId: null,
    });
    assertSessionInvariants(filled, EXERCISE_ID_SET);
  });

  it('never appends when editing an earlier row', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const firstId = started.exercises[0]!.sets[0]!.id;
    const weighted = updateSessionSet(
      started,
      { setId: firstId, weight: 100 },
      clock,
    );
    const firstComplete = updateSessionSet(
      weighted,
      { setId: firstId, reps: 8 },
      clock,
    );
    const trailingId = firstComplete.exercises[0]!.sets[1]!.id;
    const trailingWeighted = updateSessionSet(
      firstComplete,
      { setId: trailingId, weight: 60 },
      clock,
    );
    const trailingComplete = updateSessionSet(
      trailingWeighted,
      { setId: trailingId, reps: 8 },
      clock,
    );
    const afterEdit = updateSessionSet(
      trailingComplete,
      { setId: firstId, weight: 90, reps: 5 },
      clock,
    );

    expect(trailingWeighted.exercises[0]!.sets).toHaveLength(2);
    expect(trailingComplete.exercises[0]!.sets).toHaveLength(3);
    expect(trailingComplete.exercises[0]!.sets[1]).toMatchObject({
      id: trailingId,
      weight: 60,
      reps: 8,
    });
    expect(afterEdit.exercises[0]!.sets).toHaveLength(3);
    expect(afterEdit.exercises[0]!.sets[0]).toMatchObject({
      weight: 90,
      reps: 5,
    });
  });

  it('auto-appends for reps-only exercises when reps are filled', () => {
    const clock = createClock();
    const session = activeSession({
      exercises: [
        {
          id: ENTRY_ID,
          exerciseId: EXERCISE_A,
          trackingType: 'reps_only',
          sets: [set(FINISH_PLACEHOLDER, null, null)],
        },
      ],
    });

    const weightOnly = updateSessionSet(
      session,
      { setId: FINISH_PLACEHOLDER, weight: 20 },
      clock,
    );
    expect(weightOnly.exercises[0]!.sets).toHaveLength(1);
    expect(weightOnly.exercises[0]!.sets[0]!.weight).toBe(20);

    const filled = updateSessionSet(
      session,
      { setId: FINISH_PLACEHOLDER, reps: 12 },
      clock,
    );
    expect(filled.exercises[0]!.sets).toHaveLength(2);
    expect(filled.exercises[0]!.sets[0]).toEqual({
      id: FINISH_PLACEHOLDER,
      weight: null,
      reps: 12,
      duration: null,
      parentSetId: null,
    });
    expect(filled.exercises[0]!.sets[1]).toMatchObject({
      weight: null,
      reps: null,
      duration: null,
      parentSetId: null,
    });
    assertSessionInvariants(filled, EXERCISE_ID_SET);
  });

  it('auto-appends for time exercises when duration is filled', () => {
    const clock = createClock();
    const session = activeSession({
      exercises: [
        {
          id: ENTRY_ID,
          exerciseId: EXERCISE_A,
          trackingType: 'time',
          sets: [set(FINISH_PLACEHOLDER, null, null)],
        },
      ],
    });

    const filled = updateSessionSet(
      session,
      { setId: FINISH_PLACEHOLDER, duration: 45 },
      clock,
    );
    expect(filled.exercises[0]!.sets).toHaveLength(2);
    expect(filled.exercises[0]!.sets[0]).toMatchObject({
      duration: 45,
      weight: null,
      reps: null,
    });
    expect(filled.exercises[0]!.sets[1]).toMatchObject({
      duration: null,
      weight: null,
      reps: null,
    });
    assertSessionInvariants(filled, EXERCISE_ID_SET);

    const cleared = updateSessionSet(
      filled,
      { setId: FINISH_PLACEHOLDER, duration: null },
      clock,
    );
    expect(cleared.exercises[0]!.sets).toHaveLength(2);
    expect(cleared.exercises[0]!.sets[0]!.duration).toBeNull();
  });

  it('rejects completed sessions, invalid values, and missing sets', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const setId = started.exercises[0]!.sets[0]!.id;
    const completed = finishSession(started, clock);

    expect(() =>
      updateSessionSet(completed, { setId, weight: 10 }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      updateSessionSet(started, { setId, weight: -1 }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      updateSessionSet(started, { setId, reps: 1.5 }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      updateSessionSet(started, { setId, duration: -1 }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      updateSessionSet(started, { setId, duration: 1.5 }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      updateSessionSet(started, { setId: 'missing', weight: 10 }, clock),
    ).toThrow(GymNotFoundError);
  });
});

describe('addDropSet', () => {
  it('inserts drops after the parent and before the next working set', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const parentId = started.exercises[0]!.sets[0]!.id;
    const weighted = updateSessionSet(
      started,
      { setId: parentId, weight: 100 },
      clock,
    );
    const filled = updateSessionSet(
      weighted,
      { setId: parentId, reps: 5 },
      clock,
    );
    const firstDrop = addDropSet(filled, { parentSetId: parentId }, clock);
    const firstDropId = firstDrop.exercises[0]!.sets[1]!.id;
    const secondDrop = addDropSet(firstDrop, { parentSetId: parentId }, clock);
    const sets = secondDrop.exercises[0]!.sets;

    expect(sets.map((entry) => entry.parentSetId)).toEqual([
      null,
      parentId,
      parentId,
      null,
    ]);
    expect(sets[1]!.id).toBe(firstDropId);
    expect(sets[2]!.id).not.toBe(firstDropId);
    expect(sets[3]!.weight).toBeNull();
    expect(() => addDropSet(started, { parentSetId: parentId }, clock)).toThrow(
      GymValidationError,
    );
    expect(() =>
      addDropSet(secondDrop, { parentSetId: firstDropId }, clock),
    ).toThrow(GymValidationError);
    expect(() =>
      addDropSet(secondDrop, { parentSetId: 'missing' }, clock),
    ).toThrow(GymNotFoundError);
  });
});

describe('removeSessionSet', () => {
  it('cascades drops and protects the trailing placeholder', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const parentId = started.exercises[0]!.sets[0]!.id;
    const weighted = updateSessionSet(
      started,
      { setId: parentId, weight: 100 },
      clock,
    );
    const filled = updateSessionSet(
      weighted,
      { setId: parentId, reps: 5 },
      clock,
    );
    const withDrop = addDropSet(filled, { parentSetId: parentId }, clock);
    const dropId = withDrop.exercises[0]!.sets[1]!.id;
    const trailingId = withDrop.exercises[0]!.sets[2]!.id;
    const withoutDrop = removeSessionSet(withDrop, dropId, clock);
    const withoutParent = removeSessionSet(withDrop, parentId, clock);

    expect(withoutDrop.exercises[0]!.sets.map((entry) => entry.id)).toEqual([
      parentId,
      trailingId,
    ]);
    expect(withoutParent.exercises[0]!.sets.map((entry) => entry.id)).toEqual([
      trailingId,
    ]);
    expect(() => removeSessionSet(withDrop, trailingId, clock)).toThrow(
      GymValidationError,
    );
    expect(() => removeSessionSet(withDrop, 'missing', clock)).toThrow(
      GymNotFoundError,
    );
  });
});

describe('addSessionExercise', () => {
  it('appends an exercise with a placeholder and rejects duplicates', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const added = addSessionExercise(
      started,
      { exerciseId: EXERCISE_B },
      clock,
    );

    expect(added.exercises.map((entry) => entry.exerciseId)).toEqual([
      EXERCISE_A,
      EXERCISE_B,
    ]);
    expect(added.exercises[1]!.sets).toHaveLength(1);
    assertSessionInvariants(added, EXERCISE_ID_SET);
    expect(() =>
      addSessionExercise(added, { exerciseId: EXERCISE_A }, clock),
    ).toThrow(GymValidationError);
  });
});

describe('removeSessionExercise', () => {
  it('removes a session exercise and its sets', () => {
    const clock = createClock();
    const started = startSession(template(), clock);
    const entryId = started.exercises[0]!.id;
    const removed = removeSessionExercise(started, entryId, clock);

    expect(removed.exercises.map((entry) => entry.exerciseId)).toEqual([
      EXERCISE_B,
    ]);
    assertSessionInvariants(removed, EXERCISE_ID_SET);
    expect(() => removeSessionExercise(removed, entryId, clock)).toThrow(
      GymNotFoundError,
    );
  });
});

describe('moveSessionExercise', () => {
  it('reorders session exercises while preserving entries and sets', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A, EXERCISE_B] }),
      clock,
    );
    const withThird = addSessionExercise(
      started,
      { exerciseId: 'ex-c' },
      clock,
    );
    const [first, second, third] = withThird.exercises;
    const movedToTop = moveSessionExercise(withThird, third!.id, 0, clock);

    expect(movedToTop.exercises).toEqual([third, first, second]);
    expect(movedToTop.updatedAt).not.toBe(withThird.updatedAt);
    expect(moveSessionExercise(movedToTop, third!.id, 0, clock)).toBe(
      movedToTop,
    );
    assertSessionInvariants(movedToTop, new Set([...EXERCISE_ID_SET, 'ex-c']));
    expect(
      moveSessionExercise(movedToTop, first!.id, 2, clock).exercises,
    ).toEqual([third, second, first]);
  });

  it('rejects unknown exercises, out-of-range indexes, and completed sessions', () => {
    const clock = createClock();
    const started = startSession(template(), clock);
    const entryId = started.exercises[0]!.id;

    expect(() => moveSessionExercise(started, 'missing', 0, clock)).toThrow(
      GymNotFoundError,
    );
    expect(() => moveSessionExercise(started, entryId, 2, clock)).toThrow(
      GymValidationError,
    );
    expect(() => moveSessionExercise(started, entryId, -1, clock)).toThrow(
      GymValidationError,
    );
    const completed = finishSession(started, clock);
    expect(() =>
      moveSessionExercise(completed, completed.exercises[0]!.id, 1, clock),
    ).toThrow(GymValidationError);
  });
});

describe('finishSession', () => {
  it('cleans up empty rows, keeps parents with logged drops, and completes', () => {
    const clock = createClock();
    const session = finishFixture();
    const finished = finishSession(session, clock);

    expect(finished.status).toBe('completed');
    expect(finished.completedAt).not.toBeNull();
    expect(finished.updatedAt).toBe(finished.completedAt);
    expect(finished.exercises[0]!.sets.map((entry) => entry.id)).toEqual([
      FINISH_FILLED,
      FINISH_LOGGED_DROP,
      FINISH_PARENT,
      FINISH_PARENT_DROP,
    ]);
    expect(session.status).toBe('active');
    expect(session.exercises[0]!.sets).toHaveLength(7);
    assertSessionInvariants(finished, EXERCISE_ID_SET);
    expect(() => finishSession(finished, clock)).toThrow(GymValidationError);
  });
});

describe('updateSessionExerciseTrackingType', () => {
  it('switches the session entry type and appends when the trailing set is complete', () => {
    const clock = createClock();
    const session = activeSession({
      exercises: [
        {
          id: ENTRY_ID,
          exerciseId: EXERCISE_A,
          trackingType: 'weight_reps',
          sets: [set(FINISH_PLACEHOLDER, null, 8)],
        },
      ],
    });

    const switched = updateSessionExerciseTrackingType(
      session,
      { exerciseId: EXERCISE_A, trackingType: 'reps_only' },
      clock,
    );

    expect(switched.exercises[0]!.trackingType).toBe('reps_only');
    expect(switched.exercises[0]!.sets).toHaveLength(2);
    expect(switched.exercises[0]!.sets[1]!.reps).toBeNull();
    assertSessionInvariants(switched, EXERCISE_ID_SET);
  });
});

describe('session mutation guards', () => {
  it('rejects changes to completed sessions', () => {
    const clock = createClock();
    const started = startSession(
      template({ exerciseIds: [EXERCISE_A] }),
      clock,
    );
    const placeholderId = started.exercises[0]!.sets[0]!.id;
    const filled = updateSessionSet(
      started,
      { setId: placeholderId, weight: 100 },
      clock,
    );
    const completed = finishSession(filled, clock);
    const entryId = completed.exercises[0]!.id;
    const setId = completed.exercises[0]!.sets[0]!.id;

    expect(() => addDropSet(completed, { parentSetId: setId }, clock)).toThrow(
      GymValidationError,
    );
    expect(() => removeSessionSet(completed, setId, clock)).toThrow(
      GymValidationError,
    );
    expect(() =>
      addSessionExercise(completed, { exerciseId: EXERCISE_B }, clock),
    ).toThrow(GymValidationError);
    expect(() => removeSessionExercise(completed, entryId, clock)).toThrow(
      GymValidationError,
    );
  });
});
