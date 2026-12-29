'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { shouldRedirectToLanding, useStarted } from '../lib/started';
import { useStorageFailure } from './useStorageFailure';

export interface UseRequireStartedResult {
  readonly started: boolean | undefined;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly errorMessage: string | null;
  readonly retry: () => void;
}

export function useRequireStarted(): UseRequireStartedResult {
  const router = useRouter();
  const started = useStarted();
  const failure = useStorageFailure();

  useEffect(() => {
    if (shouldRedirectToLanding(started, failure.isError)) {
      router.replace('/');
    }
  }, [failure.isError, started, router]);

  return {
    started,
    isLoading: started === undefined,
    isError: failure.isError,
    errorMessage: failure.message,
    retry: failure.retry,
  };
}
