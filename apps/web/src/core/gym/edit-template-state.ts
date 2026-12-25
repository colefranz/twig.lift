import type { WorkoutTemplate } from '@branz/contracts';

export type EditTemplateState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly template: WorkoutTemplate }
  | { readonly status: 'not-found' }
  | { readonly status: 'error' };

export interface EditTemplateQuerySnapshot {
  readonly data: WorkoutTemplate | null | undefined;
  readonly isSuccess: boolean;
  readonly isError: boolean;
  readonly isFetching: boolean;
  readonly isFetchedAfterMount: boolean;
}

const LOADING_STATE: EditTemplateState = { status: 'loading' };
const ERROR_STATE: EditTemplateState = { status: 'error' };
const NOT_FOUND_STATE: EditTemplateState = { status: 'not-found' };

export function initialEditTemplateState(): EditTemplateState {
  return LOADING_STATE;
}

export function resolveEditTemplateState(
  previous: EditTemplateState,
  query: EditTemplateQuerySnapshot,
): EditTemplateState {
  if (previous.status === 'ready' || previous.status === 'not-found') {
    return previous;
  }

  if (
    query.isSuccess &&
    query.isFetchedAfterMount &&
    query.data !== undefined
  ) {
    if (query.data === null) {
      return NOT_FOUND_STATE;
    }
    return { status: 'ready', template: query.data };
  }

  if (query.isFetching) {
    return previous.status === 'error' ? LOADING_STATE : previous;
  }

  if (query.isError && query.isFetchedAfterMount) {
    return previous.status === 'error' ? previous : ERROR_STATE;
  }

  return previous;
}
