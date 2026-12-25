import type { NumericInputParseResult } from './numeric-input';

export type NumericParser = (text: string) => NumericInputParseResult;

export interface BufferedNumberState {
  readonly draft: string | null;
  readonly acknowledged: number | null;
  readonly lastRequested: number | null;
  readonly lastRequestFailed: boolean;
}

export interface BufferedNumberStep {
  readonly state: BufferedNumberState;
  readonly commit?: number | null;
}

export function createBufferedNumberState(
  value: number | null,
): BufferedNumberState {
  return {
    draft: null,
    acknowledged: value,
    lastRequested: value,
    lastRequestFailed: false,
  };
}

export function changeBufferedNumber(
  state: BufferedNumberState,
  text: string,
  parse: NumericParser,
): BufferedNumberStep {
  const parsed = parse(text);
  if (
    parsed.status === 'valid' &&
    parsed.value !== null &&
    (parsed.value !== state.lastRequested || state.lastRequestFailed)
  ) {
    return {
      state: {
        ...state,
        draft: text,
        lastRequested: parsed.value,
        lastRequestFailed: false,
      },
      commit: parsed.value,
    };
  }
  return { state: { ...state, draft: text } };
}

export function commitBufferedNumber(
  state: BufferedNumberState,
  parse: NumericParser,
): BufferedNumberStep {
  if (state.draft === null) {
    return { state };
  }
  const parsed = parse(state.draft);
  if (parsed.status === 'invalid') {
    return { state: { ...state, draft: null, lastRequestFailed: false } };
  }
  if (parsed.value === null) {
    if (state.acknowledged === null && state.lastRequested === null) {
      return { state: { ...state, draft: null, lastRequestFailed: false } };
    }
    if (state.lastRequested === null && !state.lastRequestFailed) {
      return { state };
    }
    return {
      state: {
        ...state,
        lastRequested: null,
        lastRequestFailed: false,
      },
      commit: null,
    };
  }
  if (parsed.value === state.lastRequested && !state.lastRequestFailed) {
    if (state.acknowledged === parsed.value) {
      return { state: { ...state, draft: null, lastRequestFailed: false } };
    }
    return { state };
  }
  if (parsed.value === state.acknowledged && state.lastRequestFailed) {
    return { state: { ...state, draft: null, lastRequestFailed: false } };
  }
  return {
    state: {
      ...state,
      lastRequested: parsed.value,
      lastRequestFailed: false,
    },
    commit: parsed.value,
  };
}

export function reconcileBufferedNumber(
  state: BufferedNumberState,
  acknowledged: number | null,
  parse: NumericParser,
  pending = false,
): BufferedNumberState {
  const next =
    acknowledged === state.acknowledged ? state : { ...state, acknowledged };

  if (pending) {
    return next.lastRequested === acknowledged && next.lastRequestFailed
      ? { ...next, lastRequestFailed: false }
      : next;
  }

  const settled = { ...next, lastRequested: acknowledged };
  if (settled.draft === null) {
    return settled.lastRequestFailed
      ? { ...settled, lastRequestFailed: false }
      : settled;
  }
  const parsed = parse(settled.draft);
  if (parsed.status === 'valid' && parsed.value === acknowledged) {
    return { ...settled, draft: null, lastRequestFailed: false };
  }
  const retryable = parsed.status === 'valid' && parsed.value !== acknowledged;
  return {
    ...settled,
    lastRequestFailed: retryable || settled.lastRequestFailed,
  };
}

export function revertBufferedNumber(
  state: BufferedNumberState,
  attempted: number | null,
): BufferedNumberState {
  if (state.lastRequested !== attempted) {
    return state;
  }
  return {
    ...state,
    lastRequested: state.acknowledged,
    lastRequestFailed: true,
  };
}
