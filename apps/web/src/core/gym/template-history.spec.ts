import type {
  SessionSet,
  WorkoutSession,
  WorkoutTemplate,
} from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  suggestNextTemplate,
  summarizeTemplateHistory,
} from './template-history';

const TEMPLATE_A_ID = '00000000-0000-4000-8000-000000000001';
const TEMPLATE_B_ID = '00000000-0000-4000-8000-000000000002';
const TEMPLATE_C_ID = '00000000-0000-4000-8000-000000000003';

function template(id: string, name: string): WorkoutTemplate {
  const timestamp = '2026-01-01T00:00:00.000Z';
  return {
    id,
    name,
    color: 'rose',
    exerciseIds: ['ex-a'],
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

function workingSet(
  id: string,
  {
    weight = 100,
    reps = 5,
  }: { weight?: number | null; reps?: number | null } = {},
): SessionSet {
  return {
    id: `00000000-0000-4000-8000-${id.padStart(12, '0')}`,
    weight,
    reps,
    duration: null,
    parentSetId: null,
  };
}

function session({
  id,
  templateId,
  completedAt,
  sets = [workingSet('1')],
  status = 'completed',
}: {
  readonly id: string;
  readonly templateId: string | null;
  readonly completedAt: string | null;
  readonly sets?: readonly SessionSet[];
  readonly status?: WorkoutSession['status'];
}): WorkoutSession {
  return {
    id: `00000000-0000-4000-8000-${id.padStart(12, '0')}`,
    templateId,
    name: 'Push Day',
    color: 'rose',
    status,
    startedAt: completedAt ?? '2026-01-01T00:00:00.000Z',
    completedAt,
    deletedAt: null,
    updatedAt: completedAt ?? '2026-01-01T00:00:00.000Z',
    exercises: [
      {
        id: `00000000-0000-4000-8000-${id.padStart(12, '0')}`,
        exerciseId: 'ex-a',
        trackingType: 'weight_reps',
        sets: [...sets],
      },
    ],
  };
}

describe('summarizeTemplateHistory', () => {
  it('summarizes only completed sessions for live templates', () => {
    const templates = [
      template(TEMPLATE_A_ID, 'Push Day'),
      template(TEMPLATE_B_ID, 'Pull Day'),
    ];
    const dropSet: SessionSet = {
      ...workingSet('9', { weight: 80, reps: 8 }),
      parentSetId: workingSet('1').id,
    };
    const sessions = [
      session({
        id: '1',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-02T10:00:00.000Z',
        sets: [workingSet('1'), workingSet('2'), dropSet],
      }),
      session({
        id: '2',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-05T10:00:00.000Z',
        sets: [workingSet('3'), workingSet('4', { weight: 90, reps: 6 })],
      }),
      session({
        id: '3',
        templateId: TEMPLATE_A_ID,
        completedAt: null,
        status: 'active',
        sets: [workingSet('5', { weight: null, reps: null })],
      }),
      session({
        id: '4',
        templateId: null,
        completedAt: '2026-01-06T10:00:00.000Z',
      }),
      session({
        id: '5',
        templateId: TEMPLATE_C_ID,
        completedAt: '2026-01-06T10:00:00.000Z',
      }),
    ];

    const summaries = summarizeTemplateHistory(templates, sessions);

    expect(summaries.get(TEMPLATE_A_ID)).toEqual({
      templateId: TEMPLATE_A_ID,
      completedCount: 2,
      lastCompletedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(summaries.get(TEMPLATE_B_ID)).toEqual({
      templateId: TEMPLATE_B_ID,
      completedCount: 0,
      lastCompletedAt: null,
    });
    expect(summaries.has(TEMPLATE_C_ID)).toBe(false);
  });
});

describe('suggestNextTemplate', () => {
  const templates = [
    template(TEMPLATE_A_ID, 'Push Day'),
    template(TEMPLATE_B_ID, 'Pull Day'),
  ];

  it('returns null for fewer than two templates or no completed history', () => {
    const sessionA = session({
      id: '1',
      templateId: TEMPLATE_A_ID,
      completedAt: '2026-01-02T10:00:00.000Z',
    });

    expect(
      suggestNextTemplate(
        [templates[0]!],
        summarizeTemplateHistory([templates[0]!], [sessionA]),
      ),
    ).toBeNull();
    expect(
      suggestNextTemplate(templates, summarizeTemplateHistory(templates, [])),
    ).toBeNull();
  });

  it('prefers a never-performed template once any history exists', () => {
    const sessions = [
      session({
        id: '1',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-02T10:00:00.000Z',
      }),
    ];

    expect(
      suggestNextTemplate(
        templates,
        summarizeTemplateHistory(templates, sessions),
      ),
    ).toBe(TEMPLATE_B_ID);
  });

  it('picks the least recently performed template', () => {
    const sessions = [
      session({
        id: '1',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-08T10:00:00.000Z',
      }),
      session({
        id: '2',
        templateId: TEMPLATE_B_ID,
        completedAt: '2026-01-02T10:00:00.000Z',
      }),
    ];

    expect(
      suggestNextTemplate(
        templates,
        summarizeTemplateHistory(templates, sessions),
      ),
    ).toBe(TEMPLATE_B_ID);
  });

  it('breaks recency ties by fewer completions, then template order', () => {
    const sameDay = [
      session({
        id: '1',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-02T10:00:00.000Z',
      }),
      session({
        id: '2',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-03T10:00:00.000Z',
      }),
      session({
        id: '3',
        templateId: TEMPLATE_B_ID,
        completedAt: '2026-01-03T10:00:00.000Z',
      }),
    ];
    expect(
      suggestNextTemplate(
        templates,
        summarizeTemplateHistory(templates, sameDay),
      ),
    ).toBe(TEMPLATE_B_ID);

    const allPerformedSameTime = [
      session({
        id: '4',
        templateId: TEMPLATE_A_ID,
        completedAt: '2026-01-03T10:00:00.000Z',
      }),
      session({
        id: '5',
        templateId: TEMPLATE_B_ID,
        completedAt: '2026-01-03T10:00:00.000Z',
      }),
    ];
    expect(
      suggestNextTemplate(
        templates,
        summarizeTemplateHistory(templates, allPerformedSameTime),
      ),
    ).toBe(TEMPLATE_A_ID);
  });

  it('uses template order when multiple never-performed templates compete', () => {
    const history = [
      session({
        id: '1',
        templateId: TEMPLATE_C_ID,
        completedAt: '2026-01-02T10:00:00.000Z',
      }),
    ];
    const three = [...templates, template(TEMPLATE_C_ID, 'Leg Day')];

    expect(
      suggestNextTemplate(three, summarizeTemplateHistory(three, history)),
    ).toBe(TEMPLATE_A_ID);
  });
});
