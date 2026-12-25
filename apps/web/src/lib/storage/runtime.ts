import { createAccountService, type AccountService } from '../../core/account';
import {
  createGymService,
  seedExerciseCatalog,
  type GymService,
} from '../../core/gym';
import {
  createSnapshotService,
  type SnapshotService,
} from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { createIndexedDbStorage } from '../../core/storage/indexed-db/storage';

export interface StorageRuntime {
  readonly storage: Storage;
  readonly account: AccountService;
  readonly gym: GymService;
  readonly snapshot: SnapshotService;
}

export class StorageUnavailableError extends Error {
  constructor(message = 'Local storage is not available in this browser.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

function assertIndexedDbAvailable(): void {
  if (typeof indexedDB === 'undefined' || indexedDB === null) {
    throw new StorageUnavailableError();
  }
}

export function createRuntime(
  factory: () => Storage = () => createIndexedDbStorage(),
): StorageRuntime {
  assertIndexedDbAvailable();
  const storage = factory();
  return {
    storage,
    account: createAccountService(storage),
    gym: createGymService(storage),
    snapshot: createSnapshotService(storage),
  };
}

export async function ensureStorageReady(
  runtime: StorageRuntime,
): Promise<void> {
  assertIndexedDbAvailable();
  try {
    await runtime.storage.gym.read((reader) => reader.exercises.list());
    await seedExerciseCatalog(runtime.storage);
  } catch {
    throw new StorageUnavailableError();
  }
}

export async function prepareRuntime(
  runtime: StorageRuntime,
  startIdentity: (accounts: AccountService) => Promise<void>,
): Promise<void> {
  await ensureStorageReady(runtime);
  await startIdentity(runtime.account);
}

let browserRuntime: StorageRuntime | null = null;

export function getBrowserStorage(): StorageRuntime {
  assertIndexedDbAvailable();
  if (!browserRuntime) {
    browserRuntime = createRuntime();
  }
  return browserRuntime;
}
