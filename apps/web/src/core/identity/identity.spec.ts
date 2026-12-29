import type { KeyValueStore } from '@branz/local-first/settings';
import { describe, expect, it } from 'vitest';
import {
  createIdentity,
  LEGACY_ACCOUNT_KEY,
  LEGACY_ONBOARDING_DONE_KEY,
  LEGACY_ONBOARDING_SESSION_KEY,
  STARTED_KEY,
  type IdentityChannel,
} from './identity';

interface MemoryStore extends KeyValueStore {
  readonly values: Map<string, string>;
}

function createMemoryStore(): MemoryStore {
  const values = new Map<string, string>();
  return {
    values,
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}

function createMemoryChannel(): IdentityChannel & {
  readonly publishCount: number;
} {
  const listeners = new Set<() => void>();
  let publishCount = 0;
  return {
    get publishCount() {
      return publishCount;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    publish() {
      publishCount += 1;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function createIdentityHarness() {
  const store = createMemoryStore();
  const channel = createMemoryChannel();
  return {
    store,
    channel,
    identity: createIdentity({ store, channel }),
  };
}

describe('createIdentity', () => {
  it('starts unstarted and marks the app as started idempotently', () => {
    const { store, channel, identity } = createIdentityHarness();
    let notifications = 0;
    identity.subscribe(() => {
      notifications += 1;
    });

    expect(identity.hasStarted()).toBe(false);

    identity.start();
    expect(store.get(STARTED_KEY)).not.toBeNull();
    expect(identity.hasStarted()).toBe(true);
    expect(notifications).toBe(1);
    expect(channel.publishCount).toBe(1);

    identity.start();
    expect(identity.hasStarted()).toBe(true);
    expect(notifications).toBe(1);
    expect(channel.publishCount).toBe(1);
  });

  it('migrates a legacy account or onboarding completion to started', () => {
    const accountHarness = createIdentityHarness();
    accountHarness.store.set(LEGACY_ACCOUNT_KEY, 'Cole');
    accountHarness.store.set(
      LEGACY_ONBOARDING_SESSION_KEY,
      '{"stepId":"finish"}',
    );
    accountHarness.store.set(LEGACY_ONBOARDING_DONE_KEY, '2026-01-01');

    expect(accountHarness.identity.hasStarted()).toBe(true);
    expect(accountHarness.store.get(STARTED_KEY)).not.toBeNull();
    expect(accountHarness.store.get(LEGACY_ACCOUNT_KEY)).toBeNull();
    expect(accountHarness.store.get(LEGACY_ONBOARDING_SESSION_KEY)).toBeNull();
    expect(accountHarness.store.get(LEGACY_ONBOARDING_DONE_KEY)).toBeNull();

    const doneHarness = createIdentityHarness();
    doneHarness.store.set(LEGACY_ONBOARDING_DONE_KEY, '2026-01-01');

    expect(doneHarness.identity.hasStarted()).toBe(true);
    expect(doneHarness.store.get(STARTED_KEY)).not.toBeNull();
    expect(doneHarness.store.get(LEGACY_ONBOARDING_DONE_KEY)).toBeNull();
  });

  it('does not treat an abandoned onboarding session as started', () => {
    const { store, identity } = createIdentityHarness();
    store.set(LEGACY_ONBOARDING_SESSION_KEY, '{"stepId":"account"}');

    expect(identity.hasStarted()).toBe(false);
    expect(store.get(STARTED_KEY)).toBeNull();
    expect(store.get(LEGACY_ONBOARDING_SESSION_KEY)).toBeNull();
  });

  it('notifies subscribers through the channel', () => {
    const { channel, identity } = createIdentityHarness();
    let notifications = 0;
    const unsubscribe = identity.subscribe(() => {
      notifications += 1;
    });

    channel.publish();
    expect(notifications).toBe(1);
    unsubscribe();
    channel.publish();
    expect(notifications).toBe(1);
  });
});
