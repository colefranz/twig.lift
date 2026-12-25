import 'fake-indexeddb/auto';
import { normalizeAccountName, type AccountRecord } from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import type { Storage, StorageWriteEvent } from '../storage';
import { createAppDatabase } from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import {
  AccountNotFoundError,
  AccountValidationError,
  DuplicateAccountNameError,
} from './errors';
import { createAccountService } from './service';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function createTestHarness(
  now = new Date('2026-12-01T10:00:00.000Z'),
  ids: string[] = [],
) {
  const databaseName = `twig-lift-account-test-${crypto.randomUUID()}`;
  let nextId = 0;
  const database = createAppDatabase({
    databaseName,
    now: () => now,
    createId: () => ids[nextId++] ?? crypto.randomUUID(),
  });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(databaseName);
  });
  return { databaseName, storage, accounts: createAccountService(storage) };
}

function collectWrites(storage: Storage): StorageWriteEvent[] {
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return events;
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('createAccountService', () => {
  it('creates, lists, gets, and finds accounts by normalized name', async () => {
    const accountId = '11111111-1111-4111-8111-111111111111';
    const { storage, accounts } = createTestHarness(undefined, [accountId]);

    const cole = await accounts.create({ name: '  Cole  ' });

    expect(cole).toEqual({
      id: accountId,
      name: 'Cole',
      nameKey: 'cole',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
      deletedAt: null,
    });
    expect(await accounts.get(accountId)).toEqual(cole);
    expect(await accounts.get(crypto.randomUUID())).toBeNull();
    expect(await accounts.findByName('  COLE ')).toEqual(cole);
    expect(await accounts.findByName('   ')).toBeNull();
    expect(await accounts.list()).toEqual([cole]);

    const tombstone: AccountRecord = {
      ...cole,
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Deleted Account',
      nameKey: normalizeAccountName('Deleted Account'),
      deletedAt: '2026-12-01T10:01:00.000Z',
    };
    await storage.account.write((writer) => writer.put(tombstone));
    expect(await accounts.get(tombstone.id)).toBeNull();
    expect(await accounts.findByName('deleted account')).toBeNull();
    expect(await accounts.list()).toEqual([cole]);
  });

  it('reuses a normalized existing account in findOrCreate', async () => {
    const { accounts } = createTestHarness();
    const created = await accounts.create({ name: 'Cole' });

    const reused = await accounts.findOrCreate({ name: '  COLE  ' });
    expect(reused).toEqual(created);
    expect(await accounts.list()).toHaveLength(1);

    const second = await accounts.findOrCreate({ name: 'Sam' });
    expect(second.id).not.toBe(created.id);
    expect(second.name).toBe('Sam');
    expect(await accounts.list()).toHaveLength(2);
  });

  it('renames an account with a fresh updatedAt and rejects duplicate names', async () => {
    const { accounts } = createTestHarness();
    const cole = await accounts.create({ name: 'Cole' });
    await accounts.create({ name: 'Sam' });

    const renamed = await accounts.rename(cole.id, { name: '  Nicole  ' });

    expect(renamed).toMatchObject({
      id: cole.id,
      name: 'Nicole',
      nameKey: 'nicole',
      createdAt: cole.createdAt,
      updatedAt: '2026-12-01T10:00:00.002Z',
    });
    expect(await accounts.findByName('cole')).toBeNull();
    expect(await accounts.findByName('nicole')).toEqual(renamed);

    await expect(
      accounts.rename(cole.id, { name: 'sam' }),
    ).rejects.toBeInstanceOf(DuplicateAccountNameError);
    await expect(accounts.rename(cole.id, { name: 'sam' })).rejects.toThrow(
      'An account named "sam" already exists.',
    );
    expect(await accounts.findByName('nicole')).toEqual(renamed);

    await expect(
      accounts.rename(crypto.randomUUID(), { name: 'Nobody' }),
    ).rejects.toBeInstanceOf(AccountNotFoundError);
  });

  it('reuses tombstoned names consistently across create, findOrCreate, and rename', async () => {
    const { storage, accounts } = createTestHarness();
    const tombstoneTimestamp = '2026-12-01T10:05:00.000Z';
    function tombstone(id: string, name: string): AccountRecord {
      return {
        id,
        name,
        nameKey: normalizeAccountName(name),
        createdAt: tombstoneTimestamp,
        updatedAt: tombstoneTimestamp,
        deletedAt: tombstoneTimestamp,
      };
    }

    const createdTombstone = tombstone(
      '33333333-3333-4333-8333-333333333333',
      'Cole',
    );
    const foundTombstone = tombstone(
      '44444444-4444-4444-8444-444444444444',
      'Sam',
    );
    const renamedTombstone = tombstone(
      '55555555-5555-4555-8555-555555555555',
      'Deleted',
    );
    await storage.account.write(async (writer) => {
      await writer.put(createdTombstone);
      await writer.put(foundTombstone);
      await writer.put(renamedTombstone);
    });

    const created = await accounts.create({ name: 'Cole' });
    expect(created).toMatchObject({
      id: createdTombstone.id,
      name: 'Cole',
      deletedAt: null,
    });

    const found = await accounts.findOrCreate({ name: 'sam' });
    expect(found).toMatchObject({
      id: foundTombstone.id,
      name: 'sam',
      deletedAt: null,
    });

    const active = await accounts.create({ name: 'Alex' });
    const renamed = await accounts.rename(active.id, { name: 'Deleted' });
    expect(renamed).toMatchObject({
      id: active.id,
      name: 'Deleted',
      nameKey: 'deleted',
      deletedAt: null,
    });
    const stored = await storage.account.read((reader) => reader.list());
    expect(stored.find((account) => account.id === renamedTombstone.id)).toBe(
      undefined,
    );
    expect(await accounts.findByName('deleted')).toEqual(renamed);
  });

  it('rejects duplicate creates and invalid names', async () => {
    const { accounts } = createTestHarness();
    await accounts.create({ name: 'Cole' });

    await expect(accounts.create({ name: ' cole ' })).rejects.toBeInstanceOf(
      DuplicateAccountNameError,
    );
    await expect(accounts.create({ name: '   ' })).rejects.toBeInstanceOf(
      AccountValidationError,
    );
    await expect(
      accounts.rename((await accounts.create({ name: 'Sam' })).id, {
        name: '   ',
      }),
    ).rejects.toBeInstanceOf(AccountValidationError);
  });

  it('emits accounts write events for each command', async () => {
    const { storage, accounts } = createTestHarness();
    const events = collectWrites(storage);

    const account = await accounts.create({ name: 'Cole' });
    await accounts.findOrCreate({ name: 'cole' });
    await accounts.rename(account.id, { name: 'Nicole' });

    expect(events).toEqual([
      { stores: ['accounts'], origin: 'local' },
      { stores: ['accounts'], origin: 'local' },
      { stores: ['accounts'], origin: 'local' },
    ]);
  });
});
