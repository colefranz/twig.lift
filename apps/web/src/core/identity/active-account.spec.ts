import 'fake-indexeddb/auto';
import type { AccountRecord } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAccountService } from '../account/service';
import type { KeyValueStore } from '@branz/local-first/settings';
import { createAppDatabase } from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import { createActiveAccountSession } from './active-account';
import { ACCOUNT_KEY, createIdentity, type IdentityChannel } from './identity';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function createMemoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const store: KeyValueStore & { readonly values: Map<string, string> } = {
    values,
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
  return store;
}

function createMemoryChannel(): IdentityChannel & {
  externalPublish(): void;
  readonly listenerCount: number;
} {
  const listeners = new Set<() => void>();
  const publish = () => {
    for (const listener of [...listeners]) {
      listener();
    }
  };
  return {
    get listenerCount() {
      return listeners.size;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish,
    externalPublish: publish,
  };
}

function createHarness(initial: Record<string, string> = {}) {
  const store = createMemoryStore(initial);
  const channel = createMemoryChannel();
  const identity = createIdentity({ store, channel });
  const session = createActiveAccountSession({ identity });
  return { store, channel, identity, session };
}

function createAccountServiceHarness() {
  const databaseName = `twig-lift-active-account-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(databaseName);
  });
  return createAccountService(storage);
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('createActiveAccountSession', () => {
  it('resolves signed out when no pointer is stored', async () => {
    const { session } = createHarness();
    const accounts = createAccountServiceHarness();

    expect(session.getSnapshot()).toEqual({
      status: 'loading',
      account: null,
    });
    await session.start(accounts);
    expect(session.getSnapshot()).toEqual({
      status: 'ready',
      account: null,
    });
  });

  it('migrates a legacy pointer into a database account and keeps the pointer', async () => {
    const { store, identity, session } = createHarness({
      [ACCOUNT_KEY]: 'Legacy User',
    });
    const accounts = createAccountServiceHarness();

    await session.start(accounts);

    const snapshot = session.getSnapshot();
    expect(snapshot.status).toBe('ready');
    expect(snapshot.account).toMatchObject({
      name: 'Legacy User',
      nameKey: 'legacy user',
    });
    expect(store.get(ACCOUNT_KEY)).toBe('Legacy User');
    expect(await accounts.findByName('legacy user')).toEqual(snapshot.account);
    expect(await accounts.list()).toHaveLength(1);
    expect(identity.activeName()).toBe('Legacy User');
  });

  it('resolves an existing database account without duplicating it', async () => {
    const accounts = createAccountServiceHarness();
    const existing = await accounts.create({ name: 'Cole' });
    const { store, session } = createHarness({ [ACCOUNT_KEY]: 'cole' });

    await session.start(accounts);

    expect(session.getSnapshot().account).toEqual(existing);
    expect(store.get(ACCOUNT_KEY)).toBe('Cole');
    expect(await accounts.list()).toHaveLength(1);
  });

  it('clears a stale pointer found during cross-tab re-resolution', async () => {
    const { store, channel, session } = createHarness({
      [ACCOUNT_KEY]: 'Cole',
    });
    const accounts = createAccountServiceHarness();
    await session.start(accounts);
    expect(session.getSnapshot().account?.name).toBe('Cole');

    store.set(ACCOUNT_KEY, 'Ghost');
    channel.externalPublish();

    await vi.waitFor(() => {
      expect(session.getSnapshot()).toEqual({
        status: 'ready',
        account: null,
      });
    });
    expect(store.get(ACCOUNT_KEY)).toBeNull();
  });

  it('re-resolves cross-tab pointer changes and sign-out', async () => {
    const accounts = createAccountServiceHarness();
    const existing = await accounts.create({ name: 'Alex' });
    const { store, channel, session } = createHarness();
    await session.start(accounts);
    expect(session.getSnapshot().account).toBeNull();

    store.set(ACCOUNT_KEY, 'Alex');
    channel.externalPublish();
    await vi.waitFor(() => {
      expect(session.getSnapshot().account).toEqual(existing);
    });

    store.remove(ACCOUNT_KEY);
    channel.externalPublish();
    expect(session.getSnapshot()).toEqual({
      status: 'ready',
      account: null,
    });
  });

  it('publishes a selected account and updates the pointer', async () => {
    const { store, session } = createHarness();
    const accounts = createAccountServiceHarness();
    await session.start(accounts);
    const account: AccountRecord = await accounts.create({ name: 'Sam' });

    session.selectAccount(account);

    expect(session.getSnapshot()).toEqual({
      status: 'ready',
      account,
    });
    expect(store.get(ACCOUNT_KEY)).toBe('Sam');
  });

  it('settles to an error state on resolution failure and recovers on retry', async () => {
    const failure = new Error('database read failed');
    const { store, session } = createHarness({
      [ACCOUNT_KEY]: 'Cole',
    });
    const failingAccounts = {
      findByName: vi.fn().mockRejectedValue(failure),
      findOrCreate: vi.fn(),
    };

    await expect(session.start(failingAccounts)).rejects.toBe(failure);

    expect(session.getSnapshot()).toEqual({
      status: 'error',
      account: null,
    });
    expect(store.get(ACCOUNT_KEY)).toBe('Cole');

    const workingAccounts = createAccountServiceHarness();
    await session.start(workingAccounts);

    expect(session.getSnapshot()).toMatchObject({
      status: 'ready',
      account: { name: 'Cole', nameKey: 'cole' },
    });
    expect(store.get(ACCOUNT_KEY)).toBe('Cole');
  });

  it('settles to an error state when storage readiness fails without signing out', () => {
    const { store, session } = createHarness({
      [ACCOUNT_KEY]: 'Cole',
    });

    session.fail();

    expect(session.getSnapshot()).toEqual({
      status: 'error',
      account: null,
    });
    expect(store.get(ACCOUNT_KEY)).toBe('Cole');
  });

  it('unsubscribes identity listeners on dispose and ignores later changes', async () => {
    const accounts = createAccountServiceHarness();
    const existing = await accounts.create({ name: 'Cole' });
    const { store, channel, session } = createHarness({
      [ACCOUNT_KEY]: 'Cole',
    });
    await session.start(accounts);
    expect(channel.listenerCount).toBe(1);
    expect(session.getSnapshot().account).toEqual(existing);

    session.dispose();

    expect(channel.listenerCount).toBe(0);
    store.set(ACCOUNT_KEY, 'Someone Else');
    channel.externalPublish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.getSnapshot()).toEqual({
      status: 'ready',
      account: existing,
    });
  });

  it('clears an invalid legacy pointer instead of failing', async () => {
    const { store, session } = createHarness({
      [ACCOUNT_KEY]: 'x'.repeat(61),
    });
    const accounts = createAccountServiceHarness();

    await session.start(accounts);

    expect(session.getSnapshot()).toEqual({
      status: 'ready',
      account: null,
    });
    expect(store.get(ACCOUNT_KEY)).toBeNull();
  });
});
