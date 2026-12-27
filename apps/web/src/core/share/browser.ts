import {
  createWebStorageKeyValue,
  SettingsError,
  type KeyValueStore,
} from '@branz/local-first/settings';
import { createPendingShare } from './pending-share';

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
