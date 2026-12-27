'use client';

import type { ReactNode } from 'react';
import { useRequireUser } from '../../hooks/useRequireUser';
import { AppLoadingOverlay } from '../AppLoadingOverlay';
import { StorageErrorState } from '../StorageErrorState';

export interface RequireUserProps {
  readonly children: ReactNode;
}

export function RequireUser({ children }: RequireUserProps) {
  const { user, isLoading, isError, errorMessage, retry } = useRequireUser();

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

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return <>{children}</>;
}
