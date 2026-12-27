'use client';

import { useState, type KeyboardEvent } from 'react';
import {
  changeBufferedNumber,
  commitBufferedNumber,
  createBufferedNumberState,
  reconcileBufferedNumber,
  revertBufferedNumber,
  type BufferedNumberState,
} from '../lib/buffered-number';
import {
  formatNumberInput,
  type NumericInputParseResult,
} from '../lib/numeric-input';

export interface UseBufferedNumberOptions {
  readonly value: number | null;
  readonly parse: (text: string) => NumericInputParseResult;
  readonly onCommit?: (value: number | null) => Promise<void> | void;
}

export interface BufferedNumberInput {
  readonly text: string;
  readonly onChange: (text: string) => void;
  readonly onBlur: () => void;
  readonly onKeyDown: (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
}

export function useBufferedNumber({
  value,
  parse,
  onCommit,
}: UseBufferedNumberOptions): BufferedNumberInput {
  const [state, setState] = useState<BufferedNumberState>(() =>
    createBufferedNumberState(value),
  );
  const [inFlight, setInFlight] = useState(0);
  const [reconciled, setReconciled] = useState({ value, inFlight: 0 });

  if (reconciled.value !== value || reconciled.inFlight !== inFlight) {
    setReconciled({ value, inFlight });
    const pending = inFlight > 0;
    setState((current) =>
      reconcileBufferedNumber(current, value, parse, pending),
    );
  }

  const commit = (next: number | null) => {
    if (!onCommit) {
      return;
    }
    setInFlight((count) => count + 1);
    const settle = () => {
      setInFlight((count) => Math.max(0, count - 1));
    };
    const revert = () => {
      setState((current) => revertBufferedNumber(current, next));
    };
    let result: Promise<void> | void;
    try {
      result = onCommit(next);
    } catch {
      settle();
      revert();
      return;
    }
    const promise = result as Promise<void> | undefined;
    if (promise) {
      void promise.then(settle, () => {
        settle();
        revert();
      });
      return;
    }
    settle();
  };

  const commitDraft = () => {
    const step = commitBufferedNumber(state, parse);
    setState(step.state);
    if (step.commit !== undefined) {
      commit(step.commit);
    }
  };

  const handleChange = (text: string) => {
    const step = changeBufferedNumber(state, text, parse);
    setState(step.state);
    if (step.commit !== undefined) {
      commit(step.commit);
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setState((current) => ({
        ...current,
        draft: null,
        lastRequestFailed: false,
      }));
    }
  };

  return {
    text: state.draft ?? formatNumberInput(value),
    onChange: handleChange,
    onBlur: commitDraft,
    onKeyDown: handleKeyDown,
  };
}
