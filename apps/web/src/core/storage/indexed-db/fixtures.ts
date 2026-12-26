import {
  normalizeAccountName,
  normalizeExerciseName,
  type AccountRecord,
  type ExerciseRecord,
  type WorkoutSession,
  type WorkoutTemplate,
} from '@branz/contracts';
import type { SnapshotContents } from '../ports';

export const SCHEMA_FIXTURE = {
  databaseName: 'twig-lift-db',
  version: 1,
  stores: [
    {
      name: 'accounts',
      keyPath: 'id',
      indexes: [{ name: 'byNameKey', keyPath: 'nameKey', unique: true }],
    },
    {
      name: 'exercises',
      keyPath: 'id',
      indexes: [{ name: 'byNameKey', keyPath: 'nameKey', unique: true }],
    },
    {
      name: 'workoutSessions',
      keyPath: 'id',
      indexes: [
        { name: 'byStarted', keyPath: 'startedAt', unique: false },
        { name: 'byStatus', keyPath: 'status', unique: false },
      ],
    },
    {
      name: 'workoutTemplates',
      keyPath: 'id',
      indexes: [],
    },
  ],
} as const;

const ACCOUNT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CUSTOM_EXERCISE_ID = '11111111-1111-4111-8111-111111111111';
const LIVE_TEMPLATE_ID = '22222222-2222-4222-8222-222222222222';
const DELETED_TEMPLATE_ID = '33333333-3333-4333-8333-333333333333';
const ACTIVE_SESSION_ID = '44444444-4444-4444-8444-444444444444';
const ACTIVE_SESSION_EXERCISE_ID = '55555555-5555-4555-8555-555555555555';
const ACTIVE_SESSION_SET_ID = '66666666-6666-4666-8666-666666666666';
const COMPLETED_SESSION_ID = '77777777-7777-4777-8777-777777777777';
const COMPLETED_SESSION_EXERCISE_ID = '88888888-8888-4888-8888-888888888888';
const WORKING_SET_ID = '99999999-9999-4999-8999-999999999999';
const DROP_SET_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const CREATED_AT = '2026-01-01T00:00:00.000Z';

const CUSTOM_EXERCISE_NAME = 'Fixture Curl';

export const ACCOUNT_FIXTURE: AccountRecord = {
  id: ACCOUNT_ID,
  name: 'Fixture Account',
  nameKey: normalizeAccountName('Fixture Account'),
  createdAt: CREATED_AT,
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};

const customExercise: ExerciseRecord = {
  id: CUSTOM_EXERCISE_ID,
  name: CUSTOM_EXERCISE_NAME,
  nameKey: normalizeExerciseName(CUSTOM_EXERCISE_NAME),
  isCustom: true,
  trackingType: 'weight_reps',
  createdAt: CREATED_AT,
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const builtInExercise: ExerciseRecord = {
  id: 'barbell-bench-press',
  name: 'Barbell Bench Press',
  nameKey: normalizeExerciseName('Barbell Bench Press'),
  isCustom: false,
  trackingType: 'weight_reps',
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

const liveTemplate: WorkoutTemplate = {
  id: LIVE_TEMPLATE_ID,
  name: 'Fixture Push',
  exerciseIds: ['barbell-bench-press', CUSTOM_EXERCISE_ID],
  createdAt: CREATED_AT,
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};

const deletedTemplate: WorkoutTemplate = {
  id: DELETED_TEMPLATE_ID,
  name: 'Deleted Fixture Split',
  exerciseIds: ['barbell-bench-press'],
  createdAt: CREATED_AT,
  updatedAt: '2026-01-03T00:00:00.000Z',
  deletedAt: '2026-01-03T00:00:00.000Z',
};

const activeSession: WorkoutSession = {
  id: ACTIVE_SESSION_ID,
  templateId: LIVE_TEMPLATE_ID,
  name: 'Fixture Push',
  status: 'active',
  startedAt: '2026-01-04T10:00:00.000Z',
  completedAt: null,
  updatedAt: '2026-01-04T10:00:00.000Z',
  exercises: [
    {
      id: ACTIVE_SESSION_EXERCISE_ID,
      exerciseId: 'barbell-bench-press',
      trackingType: 'weight_reps',
      sets: [
        {
          id: ACTIVE_SESSION_SET_ID,
          weight: null,
          reps: null,
          duration: null,
          parentSetId: null,
        },
      ],
    },
  ],
};

const completedSession: WorkoutSession = {
  id: COMPLETED_SESSION_ID,
  templateId: null,
  name: 'Completed Fixture',
  status: 'completed',
  startedAt: '2026-01-02T10:00:00.000Z',
  completedAt: '2026-01-02T11:00:00.000Z',
  updatedAt: '2026-01-02T11:00:00.000Z',
  exercises: [
    {
      id: COMPLETED_SESSION_EXERCISE_ID,
      exerciseId: CUSTOM_EXERCISE_ID,
      trackingType: 'weight_reps',
      sets: [
        {
          id: WORKING_SET_ID,
          weight: 20,
          reps: 10,
          duration: null,
          parentSetId: null,
        },
        {
          id: DROP_SET_ID,
          weight: 15,
          reps: 8,
          duration: null,
          parentSetId: WORKING_SET_ID,
        },
      ],
    },
  ],
};

export const GYM_FIXTURE: SnapshotContents = {
  exercises: [customExercise, builtInExercise],
  workoutTemplates: [liveTemplate, deletedTemplate],
  workoutSessions: [activeSession, completedSession],
};
