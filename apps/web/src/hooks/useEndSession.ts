'use client';

import type { WorkoutSession } from '@branz/contracts';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { commandErrorMessage } from '../lib/command-error-message';
import type { SessionCommandQueue } from './useSessionCommandQueue';

export interface UseEndSessionOptions {
  readonly ending: boolean;
  readonly queue: SessionCommandQueue;
  readonly onEndingChange: (ending: boolean) => void;
  readonly onError: (message: string | null) => void;
}

export interface EndSessionController {
  readonly cancelOpen: boolean;
  readonly finish: () => void;
  readonly requestCancel: () => void;
  readonly closeCancel: () => void;
  readonly confirmCancel: () => void;
}

export function useEndSession({
  ending,
  queue,
  onEndingChange,
  onError,
}: UseEndSessionOptions): EndSessionController {
  const router = useRouter();
  const [cancelOpen, setCancelOpen] = useState(false);
  const finishRequestedRef = useRef(false);
  const cancelRequestedRef = useRef(false);

  const runEnd = (
    action: () => Promise<WorkoutSession>,
    requestedRef: { current: boolean },
    fallbackMessage: string,
    destination: (session: WorkoutSession) => string,
  ) => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    requestedRef.current = true;
    onError(null);
    onEndingChange(true);
    void (async () => {
      try {
        const session = await action();
        router.replace(destination(session));
        requestedRef.current = false;
        onEndingChange(false);
      } catch (error: unknown) {
        requestedRef.current = false;
        onEndingChange(false);
        onError(commandErrorMessage(error, fallbackMessage));
      }
    })();
  };

  const finish = () => {
    runEnd(
      () => queue.finish(),
      finishRequestedRef,
      'Could not finish this workout.',
      (session) => `/finish?id=${encodeURIComponent(session.id)}`,
    );
  };

  const requestCancel = () => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    onError(null);
    setCancelOpen(true);
  };

  const closeCancel = () => {
    if (cancelRequestedRef.current) {
      return;
    }
    setCancelOpen(false);
  };

  const confirmCancel = () => {
    if (ending || finishRequestedRef.current || cancelRequestedRef.current) {
      return;
    }
    setCancelOpen(false);
    runEnd(
      () => queue.cancel(),
      cancelRequestedRef,
      'Could not cancel this workout.',
      () => '/home',
    );
  };

  return { cancelOpen, finish, requestCancel, closeCancel, confirmCancel };
}
