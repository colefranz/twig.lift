import {
  isSettingsError,
  type KeyValueStore,
} from '@branz/local-first/settings';

export const STARTED_KEY = 'twig-lift.started.v1';
export const LEGACY_ACCOUNT_KEY = 'twig-lift.account.v1';
export const LEGACY_ONBOARDING_SESSION_KEY = 'twig-lift.onboarding-session.v1';
export const LEGACY_ONBOARDING_DONE_KEY = 'twig-lift.onboarding-done.v1';

export interface IdentityChannel {
  subscribe(listener: () => void): () => void;
  publish(): void;
}

export interface Identity {
  hasStarted(): boolean;
  start(): void;
  subscribe(listener: () => void): () => void;
}

export interface IdentityDependencies {
  readonly store: KeyValueStore;
  readonly channel: IdentityChannel;
}

export function createIdentity({
  store,
  channel,
}: IdentityDependencies): Identity {
  let migrated = false;

  function migrateLegacy(): void {
    if (migrated) {
      return;
    }
    migrated = true;
    const started = readValue(store, STARTED_KEY) !== null;
    const legacyAccount = readValue(store, LEGACY_ACCOUNT_KEY)?.trim();
    const legacyDone = readValue(store, LEGACY_ONBOARDING_DONE_KEY) !== null;
    if (!started && (legacyAccount || legacyDone)) {
      writeValue(store, STARTED_KEY, new Date().toISOString());
    }
    removeValue(store, LEGACY_ACCOUNT_KEY);
    removeValue(store, LEGACY_ONBOARDING_SESSION_KEY);
    removeValue(store, LEGACY_ONBOARDING_DONE_KEY);
  }

  return {
    hasStarted() {
      migrateLegacy();
      return readValue(store, STARTED_KEY) !== null;
    },

    start() {
      migrateLegacy();
      if (readValue(store, STARTED_KEY) !== null) {
        return;
      }
      writeValue(store, STARTED_KEY, new Date().toISOString());
      channel.publish();
    },

    subscribe(listener) {
      return channel.subscribe(listener);
    },
  };
}

function readValue(store: KeyValueStore, key: string): string | null {
  try {
    return store.get(key);
  } catch (error) {
    if (isSettingsError(error)) {
      return null;
    }
    throw error;
  }
}

function writeValue(store: KeyValueStore, key: string, value: string): void {
  try {
    store.set(key, value);
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}

function removeValue(store: KeyValueStore, key: string): void {
  try {
    store.remove(key);
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}
