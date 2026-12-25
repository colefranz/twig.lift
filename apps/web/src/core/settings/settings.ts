import { z } from 'zod';

export const settingsSchema = z.strictObject({});

export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings: Settings = Object.freeze({});

export function parseSettings(raw: unknown): Settings {
  const parsed = settingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : defaultSettings;
}

export function mergeSettings(
  current: Settings,
  patch: Partial<Settings>,
): Settings {
  return { ...current, ...patch } as Settings;
}
