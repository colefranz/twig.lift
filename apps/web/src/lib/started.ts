'use client';

import { useSyncExternalStore } from 'react';
import { browserIdentity } from '../core/identity/browser';

export function startApp(): void {
  browserIdentity.start();
}

export function useStarted(): boolean | undefined {
  return useSyncExternalStore(
    browserIdentity.subscribe,
    browserIdentity.hasStarted,
    () => undefined,
  );
}

export function shouldRedirectToLanding(
  started: boolean | undefined,
  isError: boolean,
): boolean {
  return !isError && started === false;
}
