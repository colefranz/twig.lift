import type { WorkoutTemplate } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  initialEditTemplateState,
  resolveEditTemplateState,
  type EditTemplateQuerySnapshot,
} from './edit-template-state';

const template: WorkoutTemplate = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Push Day',
  color: 'rose',
  exerciseIds: ['bench'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
};

function snapshot(
  overrides: Partial<EditTemplateQuerySnapshot>,
): EditTemplateQuerySnapshot {
  return {
    data: template,
    isSuccess: true,
    isError: false,
    isFetching: false,
    isFetchedAfterMount: true,
    ...overrides,
  };
}

describe('resolveEditTemplateState', () => {
  it('stays loading for cached data until a fetch completes after mount', () => {
    const loading = initialEditTemplateState();

    expect(
      resolveEditTemplateState(
        loading,
        snapshot({
          isFetching: true,
          isFetchedAfterMount: false,
        }),
      ),
    ).toBe(loading);
    expect(
      resolveEditTemplateState(
        loading,
        snapshot({
          isFetching: false,
          isFetchedAfterMount: false,
        }),
      ),
    ).toBe(loading);
  });

  it('never renders cached data when the first post-mount fetch fails', () => {
    const state = resolveEditTemplateState(
      initialEditTemplateState(),
      snapshot({
        isSuccess: false,
        isError: true,
        isFetchedAfterMount: true,
      }),
    );

    expect(state).toEqual({ status: 'error' });
  });

  it('latches a fresh template after a successful post-mount fetch', () => {
    const state = resolveEditTemplateState(
      initialEditTemplateState(),
      snapshot({}),
    );

    expect(state).toEqual({ status: 'ready', template });
  });

  it('returns not-found when a fresh fetch yields null', () => {
    const state = resolveEditTemplateState(
      initialEditTemplateState(),
      snapshot({ data: null }),
    );

    expect(state).toEqual({ status: 'not-found' });
  });

  it('recovers from a first-fetch error through retry', () => {
    const errorState = resolveEditTemplateState(
      initialEditTemplateState(),
      snapshot({
        data: undefined,
        isSuccess: false,
        isError: true,
      }),
    );
    expect(errorState).toEqual({ status: 'error' });

    const retrying = resolveEditTemplateState(
      errorState,
      snapshot({
        data: undefined,
        isSuccess: false,
        isError: true,
        isFetching: true,
      }),
    );
    expect(retrying).toEqual({ status: 'loading' });

    const ready = resolveEditTemplateState(
      retrying,
      snapshot({ isFetchedAfterMount: true }),
    );
    expect(ready).toEqual({ status: 'ready', template });
  });

  it('keeps latched states across later refetch success, error, and null', () => {
    const ready = resolveEditTemplateState(
      initialEditTemplateState(),
      snapshot({}),
    );
    const changed = { ...template, name: 'Restored Push' };
    const errorSnapshot = snapshot({
      isSuccess: false,
      isError: true,
    });
    const nullSnapshot = snapshot({ data: null });

    expect(resolveEditTemplateState(ready, snapshot({ data: changed }))).toBe(
      ready,
    );
    expect(resolveEditTemplateState(ready, errorSnapshot)).toBe(ready);
    expect(resolveEditTemplateState(ready, nullSnapshot)).toBe(ready);

    const notFound = resolveEditTemplateState(
      initialEditTemplateState(),
      nullSnapshot,
    );
    expect(
      resolveEditTemplateState(notFound, snapshot({ data: template })),
    ).toBe(notFound);
  });
});
