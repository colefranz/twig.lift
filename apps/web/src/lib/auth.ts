'use client';

import type { AccountRecord } from '@branz/contracts';
import { useSyncExternalStore } from 'react';
import type { ActiveAccountSnapshot } from '../core/identity/active-account';
import { browserIdentity } from '../core/identity/browser';
import { browserActiveAccount } from './active-account';

const SERVER_SNAPSHOT: ActiveAccountSnapshot = Object.freeze({
  status: 'loading',
  account: null,
});

export function clearStoredUser(): void {
  browserIdentity.signOut();
}

export function activateAccount(account: AccountRecord): void {
  browserActiveAccount.selectAccount(account);
}

export function useActiveAccountState(): ActiveAccountSnapshot {
  return useSyncExternalStore<ActiveAccountSnapshot>(
    browserActiveAccount.subscribe,
    browserActiveAccount.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
}

export function useActiveUser(): string | null | undefined {
  const snapshot = useActiveAccountState();
  return snapshot.status === 'loading'
    ? undefined
    : (snapshot.account?.name ?? null);
}

export function useActiveAccount(): AccountRecord | null | undefined {
  const snapshot = useActiveAccountState();
  return snapshot.status === 'loading' ? undefined : snapshot.account;
}

export function shouldRedirectToLanding(
  user: string | null | undefined,
  isError: boolean,
): boolean {
  return !isError && user === null;
}
