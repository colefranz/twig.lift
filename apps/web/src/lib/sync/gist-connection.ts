import {
  createJsonSettings,
  createLocalStorageKeyValue,
  type WebStorageLike,
} from '@branz/local-first/settings';
import { z } from 'zod';

export const GIST_CONNECTION_KEY = 'twig-lift.gist-connection.v1';

const gistConnectionSchema = z.object({
  token: z.string().min(1),
  gistId: z.string().min(1).nullable(),
});

export type GistConnection = z.infer<typeof gistConnectionSchema>;

export interface GistConnectionStore {
  read(): GistConnection | null;
  write(connection: GistConnection): void;
  clear(): void;
}

export interface GistConnectionStoreOptions {
  readonly storage?: WebStorageLike;
}

function parseConnection(value: unknown): GistConnection | null {
  const parsed = gistConnectionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function createGistConnectionStore(
  options: GistConnectionStoreOptions = {},
): GistConnectionStore {
  const settings = createJsonSettings<GistConnection | null>({
    store: createLocalStorageKeyValue({ storage: options.storage }),
    key: GIST_CONNECTION_KEY,
    parse: parseConnection,
    fallback: null,
  });

  return {
    read() {
      try {
        return settings.read();
      } catch {
        return null;
      }
    },

    write(connection) {
      settings.write(connection);
    },

    clear() {
      settings.clear();
    },
  };
}
