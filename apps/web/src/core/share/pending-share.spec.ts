import type { KeyValueStore } from '@branz/local-first/settings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingShareCode,
  pendingSharedWorkoutPath,
  readPendingShareCode,
  writePendingShareCode,
} from './browser';
import {
  PENDING_SHARED_WORKOUT_KEY,
  createPendingShare,
} from './pending-share';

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

function createMemorySessionStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('createPendingShare', () => {
  it('writes, reads, and clears a pending share code', () => {
    const store = createMemoryStore();
    const pending = createPendingShare(store);

    expect(pending.read()).toBeNull();

    pending.write('  code  ');
    expect(store.get(PENDING_SHARED_WORKOUT_KEY)).toBe('code');
    expect(pending.read()).toBe('code');

    pending.clear();
    expect(store.get(PENDING_SHARED_WORKOUT_KEY)).toBeNull();
    expect(pending.read()).toBeNull();
  });

  it('clears stale codes when writing empty pending share values', () => {
    const store = createMemoryStore();
    const pending = createPendingShare(store);

    pending.write('   ');
    expect(store.values.size).toBe(0);

    pending.write('abc');
    pending.write('   ');
    expect(store.get(PENDING_SHARED_WORKOUT_KEY)).toBeNull();
    expect(pending.read()).toBeNull();
    expect(pending.path()).toBeNull();

    store.set(PENDING_SHARED_WORKOUT_KEY, '   ');
    expect(pending.read()).toBeNull();
    expect(pending.path()).toBeNull();
  });

  it('returns null when storage reads fail', () => {
    const pending = createPendingShare({
      get: () => {
        throw new Error('blocked');
      },
      set: () => undefined,
      remove: () => undefined,
    });

    expect(pending.read()).toBeNull();
  });

  it('degrades without throwing when storage writes fail', () => {
    const pending = createPendingShare({
      get: () => null,
      set: () => {
        throw new Error('quota');
      },
      remove: () => {
        throw new Error('quota');
      },
    });

    expect(() => pending.write('code')).not.toThrow();
    expect(() => pending.clear()).not.toThrow();
  });

  it('builds the unprefixed router create path from a pending code', () => {
    const store = createMemoryStore();
    const pending = createPendingShare(store);

    expect(pending.path()).toBeNull();

    pending.write('twiglift-workout1.abc');
    expect(pending.path()).toBe('/create/?share=twiglift-workout1.abc');
  });

  it('keeps the create path unprefixed when a base path is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/repo');
    vi.resetModules();

    const { createPendingShare: createPendingShareWithBasePath } =
      await import('./pending-share');
    const pending = createPendingShareWithBasePath(createMemoryStore());
    pending.write('twiglift-workout1.abc');

    expect(pending.path()).toBe('/create/?share=twiglift-workout1.abc');
  });
});

describe('browser pending share', () => {
  it('returns null when no browser session storage is available', () => {
    expect(readPendingShareCode()).toBeNull();
    expect(pendingSharedWorkoutPath()).toBeNull();
    expect(() => writePendingShareCode('code')).not.toThrow();
    expect(() => clearPendingShareCode()).not.toThrow();
  });

  it('uses sessionStorage for the pending share code and path', () => {
    vi.stubGlobal('window', { sessionStorage: createMemorySessionStorage() });

    writePendingShareCode('twiglift-workout1.abc');
    expect(readPendingShareCode()).toBe('twiglift-workout1.abc');
    expect(pendingSharedWorkoutPath()).toBe(
      '/create/?share=twiglift-workout1.abc',
    );

    clearPendingShareCode();
    expect(readPendingShareCode()).toBeNull();
    expect(pendingSharedWorkoutPath()).toBeNull();
  });
});
