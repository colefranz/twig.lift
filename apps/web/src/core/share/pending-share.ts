import {
  createWebStorageKeyValue,
  SettingsError,
  type KeyValueStore,
} from '@branz/local-first/settings';
import { sharedWorkoutPath } from './shared-workout';

export const PENDING_SHARED_WORKOUT_KEY = 'twig-lift.pending-shared-workout.v1';

const ROUTER_RELATIVE_BASE_PATH = '';

export interface PendingShare {
  read(): string | null;
  write(code: string): void;
  clear(): void;
  path(): string | null;
}

export function createPendingShare(store: KeyValueStore): PendingShare {
  function read(): string | null {
    try {
      const raw = store.get(PENDING_SHARED_WORKOUT_KEY)?.trim();
      return raw ? raw : null;
    } catch {
      return null;
    }
  }

  function write(code: string): void {
    const trimmed = code.trim();
    if (!trimmed) {
      clear();
      return;
    }
    try {
      store.set(PENDING_SHARED_WORKOUT_KEY, trimmed);
    } catch {
      return;
    }
  }

  function clear(): void {
    try {
      store.remove(PENDING_SHARED_WORKOUT_KEY);
    } catch {
      return;
    }
  }

  function path(): string | null {
    const code = read();
    return code ? sharedWorkoutPath(code, ROUTER_RELATIVE_BASE_PATH) : null;
  }

  return { read, write, clear, path };
}

function createSessionStore(): KeyValueStore {
  let resolved: KeyValueStore | null = null;

  function resolve(): KeyValueStore {
    if (resolved) {
      return resolved;
    }
    if (typeof window === 'undefined') {
      throw new SettingsError('storage-unavailable');
    }
    let storage: Storage;
    try {
      storage = window.sessionStorage;
    } catch (cause) {
      throw new SettingsError('storage-unavailable', { cause });
    }
    if (!storage) {
      throw new SettingsError('storage-unavailable');
    }
    resolved = createWebStorageKeyValue(storage);
    return resolved;
  }

  return {
    get: (key) => resolve().get(key),
    set: (key, value) => resolve().set(key, value),
    remove: (key) => resolve().remove(key),
  };
}

const browserPendingShare = createPendingShare(createSessionStore());

export function readPendingShareCode(): string | null {
  return browserPendingShare.read();
}

export function writePendingShareCode(code: string): void {
  browserPendingShare.write(code);
}

export function clearPendingShareCode(): void {
  browserPendingShare.clear();
}

export function pendingSharedWorkoutPath(): string | null {
  return browserPendingShare.path();
}
