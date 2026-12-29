'use client';

import type { ReactNode } from 'react';
import { useRequireStarted } from '../../hooks/useRequireStarted';
import { AppLoadingOverlay } from '../AppLoadingOverlay';
import { StorageErrorState } from '../StorageErrorState';

export interface RequireStartedProps {
  readonly children: ReactNode;
}

export function RequireStarted({ children }: RequireStartedProps) {
  const { started, isLoading, isError, errorMessage, retry } =
    useRequireStarted();

  if (isError) {
    return (
      <StorageErrorState
        message={
          errorMessage ?? 'Local storage is not available in this browser.'
        }
        onRetry={retry}
      />
    );
  }

  if (isLoading || started !== true) {
    return <AppLoadingOverlay />;
  }

  return <>{children}</>;
}
