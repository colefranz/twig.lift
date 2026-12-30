import type { GymRecords, WorkoutSession } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { GymValidationError } from './errors';
import { assertGymInvariants, assertSessionInvariants } from './invariants';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000010';
const SESSION_ID = '00000000-0000-4000-8000-000000000020';
const ENTRY_ID = '00000000-0000-4000-8000-000000000021';
const SET_ID = '00000000-0000-4000-8000-000000000022';

const exercise = {
  id: 'ex-a',
  name: 'Exercise A',
  nameKey: 'exercise a',
  isCustom: false,
  trackingType: 'weight_reps' as const,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

const template = {
  id: TEMPLATE_ID,
  name: 'Push Day',
  color: 'rose' as const,
  exerciseIds: ['ex-a'],
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  deletedAt: null,
};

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
        exerciseId: 'ex-a',
        trackingType: 'weight_reps',
        sets: [
          {
            id: SET_ID,
            weight: null,
            reps: null,
            duration: null,
            parentSetId: null,
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('assertGymInvariants', () => {
  it('accepts valid records and throws validation errors for violations', () => {
    const valid: GymRecords = {
      exercises: [exercise],
      workoutTemplates: [template],
      workoutSessions: [activeSession()],
    };
    assertGymInvariants(valid);

    const invalid: GymRecords = {
      ...valid,
      workoutSessions: [activeSession(), activeSession()],
    };
    let thrown: unknown;
    try {
      assertGymInvariants(invalid);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(GymValidationError);
    expect((thrown as GymValidationError).violations).toContain(
      'More than one active session',
    );
  });
});

describe('assertSessionInvariants', () => {
  it('accepts a valid active session and rejects invalid sessions', () => {
    assertSessionInvariants(activeSession(), new Set(['ex-a']));
    assertSessionInvariants(activeSession());
    const invalid = activeSession({
      exercises: [
        {
          id: ENTRY_ID,
          exerciseId: 'ex-a',
          trackingType: 'weight_reps',
          sets: [
            {
              id: SET_ID,
              weight: 100,
              reps: 5,
              duration: null,
              parentSetId: null,
            },
          ],
        },
      ],
    });

    expect(() => assertSessionInvariants(invalid, new Set(['ex-a']))).toThrow(
      GymValidationError,
    );
    expect(() => assertSessionInvariants(invalid)).toThrow(GymValidationError);
    expect(() => assertSessionInvariants(activeSession(), new Set())).toThrow(
      GymValidationError,
    );
  });
});
