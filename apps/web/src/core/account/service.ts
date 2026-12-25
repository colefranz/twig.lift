import {
  accountNameSchema,
  accountRecordSchema,
  normalizeAccountName,
  type AccountRecord,
} from '@branz/contracts';
import { ZodError } from 'zod';
import type { AccountsReader, Storage } from '../storage';
import {
  AccountNotFoundError,
  AccountValidationError,
  DuplicateAccountNameError,
} from './errors';

export interface AccountNameInput {
  readonly name: string;
}

export interface AccountService {
  list(): Promise<AccountRecord[]>;
  get(id: string): Promise<AccountRecord | null>;
  findByName(name: string): Promise<AccountRecord | null>;
  findOrCreate(input: AccountNameInput): Promise<AccountRecord>;
  create(input: AccountNameInput): Promise<AccountRecord>;
  rename(id: string, input: AccountNameInput): Promise<AccountRecord>;
}

async function withAccountValidation<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AccountValidationError(
        'Account details are invalid.',
        error.issues.map((issue) => issue.message),
      );
    }
    throw error;
  }
}

function parseAccountName(name: string): string {
  return accountNameSchema.parse(name);
}

function liveAccounts(accounts: readonly AccountRecord[]): AccountRecord[] {
  return accounts
    .filter((account) => account.deletedAt === null)
    .sort((left, right) => {
      const byName = left.name.localeCompare(right.name);
      if (byName !== 0) {
        return byName;
      }
      return left.id.localeCompare(right.id);
    });
}

async function findLiveByNameKey(
  reader: AccountsReader,
  nameKey: string,
): Promise<AccountRecord | null> {
  const account = await reader.getByNameKey(nameKey);
  return account && account.deletedAt === null ? account : null;
}

export function createAccountService(storage: Storage): AccountService {
  const clock = storage.clock;

  function createRecord(
    id: string,
    name: string,
    timestamp: string,
  ): AccountRecord {
    return accountRecordSchema.parse({
      id,
      name,
      nameKey: normalizeAccountName(name),
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    });
  }

  return {
    async list() {
      const accounts = await storage.account.read((reader) => reader.list());
      return liveAccounts(accounts);
    },

    async get(id) {
      const account = await storage.account.read((reader) => reader.get(id));
      return account && account.deletedAt === null ? account : null;
    },

    async findByName(name) {
      const nameKey = normalizeAccountName(name);
      if (!nameKey) {
        return null;
      }
      return storage.account.read((reader) =>
        findLiveByNameKey(reader, nameKey),
      );
    },

    async findOrCreate(input) {
      return withAccountValidation(() =>
        storage.account.write(async (writer) => {
          const name = parseAccountName(input.name);
          const nameKey = normalizeAccountName(name);
          const existing = await writer.getByNameKey(nameKey);
          if (existing && existing.deletedAt === null) {
            return existing;
          }
          const timestamp = clock.nextTimestamp();
          const account = createRecord(
            existing ? existing.id : clock.createId(),
            name,
            timestamp,
          );
          await writer.put(account);
          return account;
        }),
      );
    },

    async create(input) {
      return withAccountValidation(() =>
        storage.account.write(async (writer) => {
          const name = parseAccountName(input.name);
          const nameKey = normalizeAccountName(name);
          const existing = await writer.getByNameKey(nameKey);
          if (existing && existing.deletedAt === null) {
            throw new DuplicateAccountNameError(name);
          }
          const timestamp = clock.nextTimestamp();
          const account = createRecord(
            existing ? existing.id : clock.createId(),
            name,
            timestamp,
          );
          await writer.put(account);
          return account;
        }),
      );
    },

    async rename(id, input) {
      return withAccountValidation(() =>
        storage.account.write(async (writer) => {
          const name = parseAccountName(input.name);
          const nameKey = normalizeAccountName(name);
          const existing = await writer.get(id);
          if (!existing || existing.deletedAt !== null) {
            throw new AccountNotFoundError();
          }
          const conflict = await writer.getByNameKey(nameKey);
          const updated = accountRecordSchema.parse({
            ...existing,
            name,
            nameKey,
            updatedAt: clock.nextTimestamp(),
          });
          if (conflict && conflict.id !== id) {
            if (conflict.deletedAt === null) {
              throw new DuplicateAccountNameError(name);
            }
            await writer.delete(conflict.id);
          }
          await writer.put(updated);
          return updated;
        }),
      );
    },
  };
}
