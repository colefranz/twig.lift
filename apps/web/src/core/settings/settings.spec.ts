import { describe, expect, it } from 'vitest';
import { defaultSettings, mergeSettings, parseSettings } from './settings';

describe('settings', () => {
  it('parses an empty settings object', () => {
    expect(parseSettings({})).toEqual({});
    expect(defaultSettings).toEqual({});
  });

  it('falls back to defaults for missing, extra, or wrongly shaped values', () => {
    expect(parseSettings(undefined)).toEqual(defaultSettings);
    expect(parseSettings(null)).toEqual(defaultSettings);
    expect(parseSettings([])).toEqual(defaultSettings);
    expect(parseSettings({ unknown: 1 })).toEqual(defaultSettings);
  });

  it('merges patches without mutating the current settings', () => {
    const current = {};
    const next = mergeSettings(current, {});

    expect(next).toEqual({});
    expect(next).not.toBe(current);
  });
});
