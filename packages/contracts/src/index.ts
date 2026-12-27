import { z } from 'zod';
import {
  exerciseRecordSchema,
  gymInvariantViolations,
  workoutSessionSchema,
  workoutTemplateSchema,
} from './gym.js';

export * from './account.js';
export * from './gym.js';
export * from './share.js';

export const STORAGE_SNAPSHOT_VERSION = 1;

export const storageSnapshotSchema = z
  .object({
    version: z.literal(STORAGE_SNAPSHOT_VERSION),
    exportedAt: z.iso.datetime(),
    exercises: z.array(exerciseRecordSchema),
    workoutTemplates: z.array(workoutTemplateSchema),
    workoutSessions: z.array(workoutSessionSchema),
  })
  .superRefine((snapshot, ctx) => {
    for (const violation of gymInvariantViolations(snapshot)) {
      ctx.addIssue({ code: 'custom', message: violation });
    }
  });
export type StorageSnapshot = z.infer<typeof storageSnapshotSchema>;
