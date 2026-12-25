import { z } from 'zod';

export const ACCOUNT_NAME_MAX_LENGTH = 60;

export function normalizeAccountName(name: string): string {
  return name.trim().normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
}

export const accountNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(ACCOUNT_NAME_MAX_LENGTH);

export const accountRecordSchema = z
  .object({
    id: z.uuid(),
    name: accountNameSchema,
    nameKey: z
      .string()
      .min(1)
      .max(ACCOUNT_NAME_MAX_LENGTH * 2),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable(),
  })
  .refine((account) => account.nameKey === normalizeAccountName(account.name), {
    message: 'nameKey must equal normalizeAccountName(name)',
    path: ['nameKey'],
  });

export type AccountRecord = z.infer<typeof accountRecordSchema>;
