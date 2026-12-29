import type { WebStorageLike } from '@branz/local-first/settings';
import { describe, expect, it } from 'vitest';
import {
  GIST_CONNECTION_KEY,
  createGistConnectionStore,
} from './gist-connection';

function memoryStorage(): WebStorageLike & {
  readonly data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe('gist connection store', () => {
  it('reads, writes, and clears the connection outside snapshots', () => {
    const storage = memoryStorage();
    const store = createGistConnectionStore({ storage });

    expect(store.read()).toBeNull();

    store.write({ token: 'secret', gistId: null });
    expect(store.read()).toEqual({ token: 'secret', gistId: null });
    expect(storage.data.get(GIST_CONNECTION_KEY)).toContain('secret');

    store.write({ token: 'secret', gistId: 'gist-1' });
    expect(store.read()).toEqual({ token: 'secret', gistId: 'gist-1' });

    store.clear();
    expect(store.read()).toBeNull();
  });

  it('treats read failures as not connected and propagates write failures', () => {
    const failingRead: WebStorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(
      createGistConnectionStore({ storage: failingRead }).read(),
    ).toBeNull();

    const failingWrite: WebStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => undefined,
    };
    expect(() =>
      createGistConnectionStore({ storage: failingWrite }).write({
        token: 'secret',
        gistId: null,
      }),
    ).toThrow();
  });
});
