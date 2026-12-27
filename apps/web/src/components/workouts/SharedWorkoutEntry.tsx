'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  decodeSharedWorkout,
  sharedWorkoutErrorMessage,
  writePendingShareCode,
} from '../../core/share';
import { useStorageFailure } from '../../hooks/useStorageFailure';
import { useActiveUser } from '../../lib/auth';
import { useStorageState } from '../../lib/storage/storage-context';
import { AppLoadingOverlay } from '../AppLoadingOverlay';
import { StorageErrorState } from '../StorageErrorState';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { SharedWorkoutBuilder } from './SharedWorkoutBuilder';

type SignedOutOutcome =
  | { readonly code: string; readonly status: 'redirecting' }
  | {
      readonly code: string;
      readonly status: 'error';
      readonly message: string;
    };

export interface SharedWorkoutEntryProps {
  readonly code: string;
  readonly renderPage: RenderPage;
}

export function SharedWorkoutEntry({
  code,
  renderPage,
}: SharedWorkoutEntryProps) {
  const router = useRouter();
  const user = useActiveUser();
  const failure = useStorageFailure();
  const storageState = useStorageState();
  const storageReady = storageState.status === 'ready';
  const signedOut = storageReady && user === null && !failure.isError;
  const [outcome, setOutcome] = useState<SignedOutOutcome | null>(null);

  useEffect(() => {
    if (!signedOut) {
      return;
    }
    let cancelled = false;
    void decodeSharedWorkout(code).then(
      () => {
        if (cancelled) {
          return;
        }
        writePendingShareCode(code);
        setOutcome({ code, status: 'redirecting' });
        router.replace('/onboarding');
      },
      (error: unknown) => {
        if (cancelled) {
          return;
        }
        setOutcome({
          code,
          status: 'error',
          message: sharedWorkoutErrorMessage(error),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [signedOut, code, router]);

  if (failure.isError) {
    return (
      <StorageErrorState
        message={
          failure.message ?? 'Local storage is not available in this browser.'
        }
        onRetry={failure.retry}
      />
    );
  }

  if (!storageReady || user === undefined) {
    return <AppLoadingOverlay />;
  }

  if (user === null) {
    const current = outcome && outcome.code === code ? outcome : null;
    return renderPage({ content: signedOutContent(current) });
  }

  return (
    <SharedWorkoutBuilder key={code} code={code} renderPage={renderPage} />
  );
}

function signedOutContent(outcome: SignedOutOutcome | null) {
  if (!outcome || outcome.status !== 'error') {
    return <LoadingState label="Opening shared workout" />;
  }
  return (
    <ErrorPanel
      message={outcome.message}
      back={{ href: '/home', label: 'Back to home' }}
    />
  );
}
