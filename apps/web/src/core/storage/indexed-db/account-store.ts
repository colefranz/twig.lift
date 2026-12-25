import type { StoreHandles } from '@branz/local-first/storage';
import type { AccountsReader, AccountsStore, AccountsWriter } from '../ports';
import {
  ACCOUNTS_BY_NAME_KEY_INDEX,
  ACCOUNTS_STORE,
  type AppDatabase,
  type AppSchemas,
} from './database';

type AccountHandles = StoreHandles<AppSchemas, typeof ACCOUNTS_STORE>;

function createAccountsReader(
  handle: AccountHandles['accounts'],
): AccountsReader {
  return {
    get: (id) => handle.get(id),
    getByNameKey: (nameKey) =>
      handle.getByIndex(ACCOUNTS_BY_NAME_KEY_INDEX, nameKey),
    list: () => handle.getAll(),
  };
}

function createAccountsWriter(
  handle: AccountHandles['accounts'],
): AccountsWriter {
  return {
    ...createAccountsReader(handle),
    async put(account) {
      await handle.put(account);
    },
    async delete(id) {
      await handle.delete(id);
    },
  };
}

export function createAccountsStore(database: AppDatabase): AccountsStore {
  return {
    read: (work) =>
      database.read([ACCOUNTS_STORE], (stores) =>
        work(createAccountsReader(stores.accounts)),
      ),
    write: (work) =>
      database.write([ACCOUNTS_STORE], (stores) =>
        work(createAccountsWriter(stores.accounts)),
      ),
  };
}
