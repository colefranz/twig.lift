import type { AccountRecord } from '@branz/contracts';
import { AccountValidationError } from '../account/errors';
import type { Identity } from './identity';

export interface AccountDirectory {
  findByName(name: string): Promise<AccountRecord | null>;
  findOrCreate(input: { readonly name: string }): Promise<AccountRecord>;
}

export type ActiveAccountStatus = 'loading' | 'ready' | 'error';

export interface ActiveAccountSnapshot {
  readonly status: ActiveAccountStatus;
  readonly account: AccountRecord | null;
}

export interface ActiveAccountSessionDeps {
  readonly identity: Pick<
    Identity,
    'activeName' | 'setName' | 'signOut' | 'subscribe'
  >;
}

export interface ActiveAccountSession {
  getSnapshot(): ActiveAccountSnapshot;
  subscribe(listener: () => void): () => void;
  start(accounts: AccountDirectory): Promise<void>;
  selectAccount(account: AccountRecord): void;
  fail(): void;
  dispose(): void;
}

const LOADING_SNAPSHOT: ActiveAccountSnapshot = Object.freeze({
  status: 'loading',
  account: null,
});

function sameAccount(
  left: AccountRecord | null,
  right: AccountRecord | null,
): boolean {
  if (left === right) {
    return true;
  }
  if (!left || !right) {
    return false;
  }
  return (
    left.id === right.id &&
    left.name === right.name &&
    left.updatedAt === right.updatedAt &&
    left.deletedAt === right.deletedAt
  );
}

export function createActiveAccountSession({
  identity,
}: ActiveAccountSessionDeps): ActiveAccountSession {
  const listeners = new Set<() => void>();
  let snapshot = LOADING_SNAPSHOT;
  let accounts: AccountDirectory | null = null;
  let stopIdentity: (() => void) | null = null;
  let generation = 0;
  let resolveVersion = 0;

  function setSnapshot(next: ActiveAccountSnapshot): void {
    if (
      snapshot.status === next.status &&
      sameAccount(snapshot.account, next.account)
    ) {
      return;
    }
    snapshot = next;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  async function resolvePointer(
    expectedGeneration: number,
    migrate: boolean,
  ): Promise<AccountRecord | null> {
    const name = identity.activeName();
    if (!name) {
      return null;
    }
    if (!accounts) {
      throw new Error('Account storage is not ready.');
    }

    let account = await accounts.findByName(name);
    if (expectedGeneration !== generation) {
      return null;
    }
    if (account) {
      if (identity.activeName() === name && account.name !== name) {
        identity.setName(account.name);
      }
      return account;
    }

    if (!migrate) {
      if (identity.activeName() === name) {
        identity.signOut();
      }
      return null;
    }

    try {
      account = await accounts.findOrCreate({ name });
    } catch (error) {
      if (error instanceof AccountValidationError) {
        if (identity.activeName() === name) {
          identity.signOut();
        }
        return null;
      }
      throw error;
    }

    if (expectedGeneration !== generation) {
      return null;
    }
    if (identity.activeName() === name && account.name !== name) {
      identity.setName(account.name);
    }
    return account;
  }

  function fail(): void {
    generation += 1;
    resolveVersion += 1;
    stopIdentity?.();
    stopIdentity = null;
    accounts = null;
    setSnapshot({ status: 'error', account: null });
  }

  function reconcile(expectedGeneration: number): void {
    if (expectedGeneration !== generation) {
      return;
    }

    const version = ++resolveVersion;
    const name = identity.activeName();
    if (!name) {
      setSnapshot({ status: 'ready', account: null });
      return;
    }
    if (snapshot.status === 'ready' && snapshot.account?.name === name) {
      return;
    }

    void resolvePointer(expectedGeneration, false).then(
      (account) => {
        if (expectedGeneration !== generation || version !== resolveVersion) {
          return;
        }
        setSnapshot({ status: 'ready', account });
      },
      () => {
        // Keep the current snapshot when a background re-resolution fails.
      },
    );
  }

  return {
    getSnapshot() {
      return snapshot;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async start(directory) {
      const expectedGeneration = ++generation;
      accounts = directory;
      stopIdentity?.();
      stopIdentity = null;
      const version = ++resolveVersion;
      setSnapshot(LOADING_SNAPSHOT);

      try {
        const account = await resolvePointer(expectedGeneration, true);
        if (expectedGeneration !== generation || version !== resolveVersion) {
          return;
        }

        setSnapshot({ status: 'ready', account });
        stopIdentity = identity.subscribe(() => reconcile(expectedGeneration));

        if (identity.activeName() !== (account?.name ?? null)) {
          reconcile(expectedGeneration);
        }
      } catch (error) {
        if (expectedGeneration === generation) {
          fail();
        }
        throw error;
      }
    },

    selectAccount(account) {
      resolveVersion += 1;
      setSnapshot({ status: 'ready', account });
      if (identity.activeName() !== account.name) {
        identity.setName(account.name);
      }
    },

    fail,

    dispose() {
      generation += 1;
      resolveVersion += 1;
      stopIdentity?.();
      stopIdentity = null;
    },
  };
}
