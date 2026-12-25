'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { shouldRedirectToLanding, useActiveUser } from '../lib/auth';
import { useStorageFailure } from './useStorageFailure';

export interface UseRequireUserResult {
  readonly user: string | null | undefined;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly errorMessage: string | null;
  readonly retry: () => void;
}

export function useRequireUser(): UseRequireUserResult {
  const router = useRouter();
  const user = useActiveUser();
  const failure = useStorageFailure();

  useEffect(() => {
    if (shouldRedirectToLanding(user, failure.isError)) {
      router.replace('/');
    }
  }, [failure.isError, user, router]);

  return {
    user,
    isLoading: user === undefined,
    isError: failure.isError,
    errorMessage: failure.message,
    retry: failure.retry,
  };
}
