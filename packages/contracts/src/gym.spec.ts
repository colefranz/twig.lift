import { describe, expect, it } from 'vitest';
import {
  RECORD_NAME_MAX_LENGTH,
  exerciseRecordSchema,
  gymInvariantViolations,
  normalizeExerciseName,
  sessionExerciseSchema,
  sessionInvariantViolations,
  sessionSetSchema,
  workoutColorFromName,
  workoutColorSchema,
  workoutSessionSchema,
  workoutTemplateSchema,
  type ExerciseRecord,
  type GymRecords,
  type SessionSet,
  type WorkoutSession,
  type WorkoutTemplate,
} from './gym.js';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000001';
const DELETED_TEMPLATE_ID = '00000000-0000-4000-8000-000000000002';
const SESSION_ID = '00000000-0000-4000-8000-000000000003';
const SECOND_SESSION_ID = '00000000-0000-4000-8000-000000000004';
const EXERCISE_ENTRY_ID = '00000000-0000-4000-8000-000000000005';
const SECOND_EXERCISE_ENTRY_ID = '00000000-0000-4000-8000-000000000006';
const WORKING_SET_ID = '00000000-0000-4000-8000-000000000007';
const DROP_SET_ID = '00000000-0000-4000-8000-000000000008';
const PLACEHOLDER_SET_ID = '00000000-0000-4000-8000-000000000009';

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

function template(overrides: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return {
    id: TEMPLATE_ID,
    name: 'Push day',
    color: 'rose',
    exerciseIds: ['ex-a'],
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
    ...overrides,
  };
}

function set(overrides: Partial<SessionSet> = {}): SessionSet {
  return {
    id: WORKING_SET_ID,
    weight: 100,
    reps: 5,
    duration: null,
    parentSetId: null,
    ...overrides,
  };
}

function session(overrides: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: SESSION_ID,
    templateId: TEMPLATE_ID,
    name: 'Push day',
    color: 'rose',
    status: 'completed',
    startedAt: TIMESTAMP,
    completedAt: '2026-01-01T01:00:00.000Z',
    deletedAt: null,
    updatedAt: '2026-01-01T01:00:00.000Z',
    exercises: [
      {
        id: EXERCISE_ENTRY_ID,
        exerciseId: 'ex-a',
        trackingType: 'weight_reps',
        sets: [{ ...set(), id: WORKING_SET_ID }],
      },
    ],
    ...overrides,
  };
}

function activeSession(overrides: Partial<WorkoutSession> = {}) {
  return session({
    status: 'active',
    completedAt: null,
    updatedAt: TIMESTAMP,
    exercises: [
      {
        id: EXERCISE_ENTRY_ID,
        exerciseId: 'ex-a',
        trackingType: 'weight_reps',
        sets: [
          {
            id: PLACEHOLDER_SET_ID,
            weight: null,
            reps: null,
            duration: null,
            parentSetId: null,
          },
        ],
      },
    ],
    ...overrides,
  });
}

function gymRecords(overrides: Partial<GymRecords> = {}): GymRecords {
  return {
    exercises: [exercise('ex-a')],
    workoutTemplates: [],
    workoutSessions: [],
    ...overrides,
  };
}

describe('normalizeExerciseName', () => {
  it('trims, normalizes unicode, lowercases, and collapses whitespace', () => {
    expect(normalizeExerciseName('  Barbell   Bench\tPress  ')).toBe(
      'barbell bench press',
    );
    expect(normalizeExerciseName('Cafe\u0301  PRESS')).toBe('café press');
  });
});

describe('exerciseRecordSchema', () => {
  it('accepts built-in readable ids and custom uuid ids', () => {
    const builtIn = exercise('barbell-bench-press', {
      name: '  Barbell Bench Press  ',
    });

    expect(exerciseRecordSchema.parse(builtIn)).toEqual({
      ...builtIn,
      name: 'Barbell Bench Press',
    });

    const custom = exercise('0f8fad5b-d9cb-469f-a165-70867728950e', {
      name: 'Custom Curl',
      isCustom: true,
    });

    expect(exerciseRecordSchema.parse(custom)).toEqual(custom);
  });

  it('defaults missing trackingType to weight_reps and accepts supported types', () => {
    const legacy = exercise('ex-a');
    const withoutTrackingType = {
      id: legacy.id,
      name: legacy.name,
      nameKey: legacy.nameKey,
      isCustom: legacy.isCustom,
      createdAt: legacy.createdAt,
      updatedAt: legacy.updatedAt,
    };

    expect(exerciseRecordSchema.parse(withoutTrackingType)).toMatchObject({
      trackingType: 'weight_reps',
    });
    expect(
      exerciseRecordSchema.parse(
        exercise('ex-a', { trackingType: 'reps_only' }),
      ).trackingType,
    ).toBe('reps_only');
    expect(
      exerciseRecordSchema.parse(exercise('ex-a', { trackingType: 'time' }))
        .trackingType,
    ).toBe('time');
    expect(() =>
      exerciseRecordSchema.parse(
        exercise('ex-a', {
          trackingType: 'distance' as unknown as 'time',
        }),
      ),
    ).toThrow();
  });

  it('accepts a max-length name whose normalized key expands in length', () => {
    const name = 'İ'.repeat(RECORD_NAME_MAX_LENGTH);
    const nameKey = normalizeExerciseName(name);

    expect(name.length).toBe(RECORD_NAME_MAX_LENGTH);
    expect(nameKey.length).toBeGreaterThan(RECORD_NAME_MAX_LENGTH);
    expect(exerciseRecordSchema.parse(exercise('ex-a', { name })).nameKey).toBe(
      nameKey,
    );
  });

  it('rejects mismatched keys, blank names, and invalid timestamps', () => {
    expect(() =>
      exerciseRecordSchema.parse(
        exercise('ex-a', { name: 'Bench Press', nameKey: 'bench' }),
      ),
    ).toThrow();
    expect(() =>
      exerciseRecordSchema.parse(exercise('ex-a', { name: '   ' })),
    ).toThrow();
    expect(() =>
      exerciseRecordSchema.parse(exercise('ex-a', { createdAt: 'yesterday' })),
    ).toThrow();
    expect(() => exerciseRecordSchema.parse(exercise('   '))).toThrow();
  });
});

describe('workoutTemplateSchema', () => {
  it('accepts live templates with ordered references and tombstones', () => {
    const live = template({ exerciseIds: ['ex-b', 'ex-a'] });
    const deleted = template({
      id: DELETED_TEMPLATE_ID,
      deletedAt: '2026-01-02T00:00:00.000Z',
    });

    expect(workoutTemplateSchema.parse(live)).toEqual(live);
    expect(workoutTemplateSchema.parse(deleted)).toEqual(deleted);
  });

  it('defaults missing workout colors from the normalized name', () => {
    const configured = template({ color: 'violet' });
    expect(workoutTemplateSchema.parse(configured).color).toBe('violet');

    const { color: _color, ...legacy } = template();
    expect(workoutTemplateSchema.parse(legacy).color).toBe(
      workoutColorFromName('Push day'),
    );
    expect(
      workoutColorSchema.safeParse(workoutColorFromName('  PUSH   day '))
        .success,
    ).toBe(true);
    expect(() => workoutColorSchema.parse('neon')).toThrow();
  });

  it('rejects invalid ids, timestamps, and missing fields', () => {
    expect(() =>
      workoutTemplateSchema.parse(template({ id: 'not-a-uuid' })),
    ).toThrow();
    expect(() =>
      workoutTemplateSchema.parse(
        template({ deletedAt: undefined as unknown as null }),
      ),
    ).toThrow();
    expect(() =>
      workoutTemplateSchema.parse(template({ updatedAt: 'yesterday' })),
    ).toThrow();
  });
});

describe('session schemas', () => {
  it('accepts working sets, drops, and empty placeholders', () => {
    const workingSet = set();
    const dropSet = set({
      id: DROP_SET_ID,
      weight: 80,
      reps: 8,
      duration: null,
      parentSetId: WORKING_SET_ID,
    });
    const placeholder = set({
      id: PLACEHOLDER_SET_ID,
      weight: null,
      reps: null,
    });

    expect(sessionSetSchema.parse(workingSet)).toEqual(workingSet);
    expect(sessionSetSchema.parse(dropSet)).toEqual(dropSet);
    expect(sessionSetSchema.parse(placeholder)).toEqual(placeholder);
    expect(
      sessionExerciseSchema.parse({
        id: EXERCISE_ENTRY_ID,
        exerciseId: 'barbell-bench-press',
        trackingType: 'weight_reps',
        sets: [workingSet],
      }),
    ).toEqual({
      id: EXERCISE_ENTRY_ID,
      exerciseId: 'barbell-bench-press',
      trackingType: 'weight_reps',
      sets: [workingSet],
    });
    expect(workoutSessionSchema.parse(session())).toEqual(session());

    const { color: _color, ...legacySession } = session();
    expect(workoutSessionSchema.parse(legacySession).color).toBe(
      workoutColorFromName('Push day'),
    );
  });

  it('defaults missing trackingType and duration fields', () => {
    const parsedSet = sessionSetSchema.parse({
      id: WORKING_SET_ID,
      weight: null,
      reps: null,
      parentSetId: null,
    });
    expect(parsedSet.duration).toBeNull();

    const parsedExercise = sessionExerciseSchema.parse({
      id: EXERCISE_ENTRY_ID,
      exerciseId: 'ex-a',
      sets: [parsedSet],
    });
    expect(parsedExercise.trackingType).toBe('weight_reps');

    expect(
      sessionSetSchema.parse(set({ duration: 45, weight: null, reps: null }))
        .duration,
    ).toBe(45);
  });

  it('rejects non-uuid nested ids and invalid set values', () => {
    expect(() => sessionSetSchema.parse(set({ id: 'set-1' }))).toThrow();
    expect(() =>
      sessionSetSchema.parse(set({ parentSetId: 'parent-1' })),
    ).toThrow();
    expect(() => sessionSetSchema.parse(set({ weight: -1 }))).toThrow();
    expect(() => sessionSetSchema.parse(set({ weight: Number.NaN }))).toThrow();
    expect(() => sessionSetSchema.parse(set({ reps: 1.5 }))).toThrow();
    expect(() => sessionSetSchema.parse(set({ reps: -1 }))).toThrow();
    expect(() => sessionSetSchema.parse(set({ duration: -1 }))).toThrow();
    expect(() => sessionSetSchema.parse(set({ duration: 1.5 }))).toThrow();
  });
});

describe('gymInvariantViolations', () => {
  it('accepts a consistent gym dataset', () => {
    expect(
      gymInvariantViolations(
        gymRecords({
          workoutTemplates: [
            template({ exerciseIds: ['ex-a', 'ex-b'] }),
            template({
              id: DELETED_TEMPLATE_ID,
              deletedAt: '2026-01-02T00:00:00.000Z',
            }),
          ],
          workoutSessions: [
            activeSession(),
            session({
              id: SECOND_SESSION_ID,
              exercises: [
                {
                  id: SECOND_EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-b',
                  trackingType: 'weight_reps',
                  sets: [
                    { ...set(), id: WORKING_SET_ID },
                    {
                      id: DROP_SET_ID,
                      weight: 80,
                      reps: 8,
                      duration: null,
                      parentSetId: WORKING_SET_ID,
                    },
                  ],
                },
              ],
            }),
          ],
          exercises: [exercise('ex-a'), exercise('ex-b')],
        }),
      ),
    ).toEqual([]);
  });

  it('flags duplicate ids and exercise keys', () => {
    expect(
      gymInvariantViolations(
        gymRecords({
          exercises: [
            exercise('ex-a', { name: 'Bench Press' }),
            exercise('ex-b', { name: 'bench   press' }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining(['Duplicate exercise nameKey: bench press']),
    );
    expect(
      gymInvariantViolations(
        gymRecords({
          exercises: [exercise('ex-a'), exercise('ex-a')],
        }),
      ),
    ).toContain('Duplicate exercise id: ex-a');
    expect(
      gymInvariantViolations(
        gymRecords({
          workoutTemplates: [template(), template({ name: 'Pull day' })],
        }),
      ),
    ).toContain(`Duplicate template id: ${TEMPLATE_ID}`);
  });

  it('flags template and session reference problems', () => {
    expect(
      gymInvariantViolations(
        gymRecords({
          workoutTemplates: [
            template({ exerciseIds: ['ex-a', 'ex-a', 'missing'] }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        `Template ${TEMPLATE_ID} repeats exercise: ex-a`,
        `Template ${TEMPLATE_ID} references unknown exercise: missing`,
      ]),
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutTemplates: [template({ exerciseIds: [] })],
        }),
      ),
    ).toContain(`Live template ${TEMPLATE_ID} has no exercises`);

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [set()],
                },
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [
                    {
                      id: DROP_SET_ID,
                      weight: 90,
                      reps: 5,
                      duration: null,
                      parentSetId: null,
                    },
                  ],
                },
              ],
            }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        `Session ${SESSION_ID} repeats exercise entry: ${EXERCISE_ENTRY_ID}`,
        `Session ${SESSION_ID} repeats exercise: ex-a`,
      ]),
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'missing',
                  trackingType: 'weight_reps',
                  sets: [set()],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain(`Session ${SESSION_ID} references unknown exercise: missing`);
  });

  it('flags invalid drop parent ordering and nesting', () => {
    const nestedDrop: SessionSet = {
      id: DROP_SET_ID,
      weight: 80,
      reps: 8,
      duration: null,
      parentSetId: WORKING_SET_ID,
    };
    const orphanDrop: SessionSet = {
      id: PLACEHOLDER_SET_ID,
      weight: 70,
      reps: 10,
      duration: null,
      parentSetId: DROP_SET_ID,
    };

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [nestedDrop, set()],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain(
      `Drop set ${DROP_SET_ID} in session ${SESSION_ID} must follow its working set`,
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [set(), nestedDrop, orphanDrop],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain(
      `Drop set ${PLACEHOLDER_SET_ID} in session ${SESSION_ID} must follow its working set`,
    );
  });

  it('enforces active placeholder, completed cleanup, and single active rules', () => {
    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            activeSession({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [set()],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain(
      `Active session ${SESSION_ID} exercise ${EXERCISE_ENTRY_ID} must end with an incomplete working set`,
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [
                    {
                      id: WORKING_SET_ID,
                      weight: null,
                      reps: null,
                      duration: null,
                      parentSetId: null,
                    },
                  ],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain(
      `Completed session ${SESSION_ID} has an empty working set without drops: ${WORKING_SET_ID}`,
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            session({
              exercises: [
                {
                  id: EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [
                    {
                      id: DROP_SET_ID,
                      weight: null,
                      reps: null,
                      duration: null,
                      parentSetId: WORKING_SET_ID,
                    },
                    set(),
                  ],
                },
              ],
            }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        `Drop set ${DROP_SET_ID} in session ${SESSION_ID} must follow its working set`,
        `Completed session ${SESSION_ID} has an empty drop set: ${DROP_SET_ID}`,
      ]),
    );

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            activeSession(),
            activeSession({
              id: SECOND_SESSION_ID,
              exercises: [
                {
                  id: SECOND_EXERCISE_ENTRY_ID,
                  exerciseId: 'ex-a',
                  trackingType: 'weight_reps',
                  sets: [
                    {
                      id: DROP_SET_ID,
                      weight: null,
                      reps: null,
                      duration: null,
                      parentSetId: null,
                    },
                  ],
                },
              ],
            }),
          ],
        }),
      ),
    ).toContain('More than one active session');

    expect(
      gymInvariantViolations(
        gymRecords({
          workoutSessions: [
            activeSession({ completedAt: TIMESTAMP }),
            session({ id: SECOND_SESSION_ID, completedAt: null }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        `Active session ${SESSION_ID} has completedAt`,
        `Completed session ${SECOND_SESSION_ID} is missing completedAt`,
      ]),
    );
  });
});

describe('sessionInvariantViolations', () => {
  it('validates a single session against the known exercise ids', () => {
    const validSession = activeSession();

    expect(sessionInvariantViolations(validSession, new Set(['ex-a']))).toEqual(
      [],
    );
    expect(sessionInvariantViolations(validSession)).toEqual([]);
    expect(sessionInvariantViolations(validSession, new Set())).toContain(
      `Session ${SESSION_ID} references unknown exercise: ex-a`,
    );
    expect(
      sessionInvariantViolations(activeSession({ completedAt: TIMESTAMP })),
    ).toContain(`Active session ${SESSION_ID} has completedAt`);
    expect(
      sessionInvariantViolations(
        activeSession({
          exercises: [
            {
              id: EXERCISE_ENTRY_ID,
              exerciseId: 'ex-a',
              trackingType: 'weight_reps',
              sets: [set()],
            },
          ],
        }),
        new Set(['ex-a']),
      ),
    ).toContain(
      `Active session ${SESSION_ID} exercise ${EXERCISE_ENTRY_ID} must end with an incomplete working set`,
    );
    expect(
      sessionInvariantViolations(
        activeSession({
          exercises: [
            {
              id: EXERCISE_ENTRY_ID,
              exerciseId: 'ex-a',
              trackingType: 'weight_reps',
              sets: [
                {
                  id: PLACEHOLDER_SET_ID,
                  weight: 100,
                  reps: null,
                  duration: null,
                  parentSetId: null,
                },
              ],
            },
          ],
        }),
        new Set(['ex-a']),
      ),
    ).toEqual([]);
  });

  it('validates tombstones and defaults deletedAt for legacy sessions', () => {
    const deleted = session({ deletedAt: TIMESTAMP });
    const { deletedAt: _legacyDeletedAt, ...legacy } = session();

    expect(sessionInvariantViolations(deleted)).toEqual([]);
    expect(
      sessionInvariantViolations(activeSession({ deletedAt: TIMESTAMP })),
    ).toContain(`Active session ${SESSION_ID} has deletedAt`);
    expect(workoutSessionSchema.parse(legacy).deletedAt).toBeNull();
  });

  it('applies tracking-type metrics to active and completed invariants', () => {
    const completedTime = session({
      exercises: [
        {
          id: EXERCISE_ENTRY_ID,
          exerciseId: 'ex-a',
          trackingType: 'time',
          sets: [
            {
              id: WORKING_SET_ID,
              weight: null,
              reps: null,
              duration: 45,
              parentSetId: null,
            },
          ],
        },
      ],
    });
    const activeReps = activeSession({
      exercises: [
        {
          id: EXERCISE_ENTRY_ID,
          exerciseId: 'ex-a',
          trackingType: 'reps_only',
          sets: [
            {
              id: PLACEHOLDER_SET_ID,
              weight: null,
              reps: 12,
              duration: null,
              parentSetId: null,
            },
          ],
        },
      ],
    });

    expect(sessionInvariantViolations(completedTime)).toEqual([]);
    expect(sessionInvariantViolations(activeReps)).toContain(
      `Active session ${SESSION_ID} exercise ${EXERCISE_ENTRY_ID} must end with an incomplete working set`,
    );
  });
});
