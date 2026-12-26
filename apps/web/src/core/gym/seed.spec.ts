import 'fake-indexeddb/auto';
import { normalizeExerciseName } from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import type { Storage, StorageWriteEvent } from '../storage';
import { createAppDatabase } from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import { BUILT_IN_EXERCISES, seedExerciseCatalog } from './seed';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorage(): { storage: Storage; events: StorageWriteEvent[] } {
  const name = `twig-lift-seed-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return { storage, events };
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('seedExerciseCatalog', () => {
  it('defines a stable catalog of built-in exercises with unique keys and ids', () => {
    expect(BUILT_IN_EXERCISES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(BUILT_IN_EXERCISES.map((entry) => entry.id)).size).toBe(
      BUILT_IN_EXERCISES.length,
    );
    expect(
      new Set(
        BUILT_IN_EXERCISES.map((entry) => normalizeExerciseName(entry.name)),
      ).size,
    ).toBe(BUILT_IN_EXERCISES.length);
  });

  it('pre-tags tracking types on the built-in catalog', () => {
    const byId = new Map(
      BUILT_IN_EXERCISES.map((entry) => [entry.id, entry.trackingType]),
    );

    expect(byId.get('barbell-bench-press')).toBe('weight_reps');
    expect(byId.get('push-up')).toBe('reps_only');
    expect(byId.get('sit-up')).toBe('reps_only');
    expect(byId.get('v-up')).toBe('reps_only');
    expect(byId.get('cable-crunch')).toBe('weight_reps');
    expect(byId.get('plank')).toBe('time');
    expect(byId.get('hollow-body-hold')).toBe('time');
    expect(
      BUILT_IN_EXERCISES.every((entry) =>
        ['weight_reps', 'reps_only', 'time'].includes(entry.trackingType),
      ),
    ).toBe(true);
  });

  it('seeds the built-in catalog when empty and is idempotent', async () => {
    const { storage, events } = trackStorage();

    const inserted = await seedExerciseCatalog(storage);
    const exercises = await storage.gym.exercises.read((reader) =>
      reader.list(),
    );

    expect(inserted).toBe(BUILT_IN_EXERCISES.length);
    expect(exercises).toHaveLength(BUILT_IN_EXERCISES.length);
    expect(
      exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        nameKey: exercise.nameKey,
        isCustom: exercise.isCustom,
        trackingType: exercise.trackingType,
      })),
    ).toEqual(
      [...BUILT_IN_EXERCISES]
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          nameKey: normalizeExerciseName(entry.name),
          isCustom: false,
          trackingType: entry.trackingType,
        }))
        .sort((left, right) => (left.id < right.id ? -1 : 1)),
    );
    expect(events[0]).toEqual({ stores: ['exercises'], origin: 'local' });

    const secondInsert = await seedExerciseCatalog(storage);
    expect(secondInsert).toBe(0);
    expect(
      await storage.gym.exercises.read((reader) => reader.list()),
    ).toHaveLength(BUILT_IN_EXERCISES.length);
  });

  it('does not seed when the catalog already has an exercise', async () => {
    const { storage } = trackStorage();
    const timestamp = storage.clock.nextTimestamp();
    await storage.gym.exercises.write((writer) =>
      writer.put({
        id: 'custom-curl',
        name: 'Custom Curl',
        nameKey: normalizeExerciseName('Custom Curl'),
        isCustom: true,
        trackingType: 'weight_reps',
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    );

    await expect(seedExerciseCatalog(storage)).resolves.toBe(0);
    expect(
      await storage.gym.exercises.read((reader) => reader.list()),
    ).toHaveLength(1);
  });
});
