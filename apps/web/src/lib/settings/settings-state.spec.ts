import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../core/settings';
import {
  applySettingsWriteFailure,
  applySettingsWriteSuccess,
  hydrateSettings,
  initialSettingsState,
  resolveSettingsUpdate,
  SETTINGS_WRITE_ERROR,
  type SettingsState,
} from './settings-state';

describe('settings state', () => {
  it('starts unhydrated with default settings and no error', () => {
    expect(initialSettingsState).toEqual({
      settings: defaultSettings,
      error: null,
      hydrated: false,
    });
  });

  it('hydrates stored settings and marks state ready', () => {
    const hydrated = hydrateSettings(initialSettingsState, {});

    expect(hydrated).toEqual({
      settings: {},
      error: null,
      hydrated: true,
    });
  });

  it('resolves no update before hydration so stored settings are not overwritten', () => {
    const beforeHydrate = resolveSettingsUpdate(initialSettingsState, {});

    expect(beforeHydrate).toBeNull();

    const hydrated = hydrateSettings(initialSettingsState, {});
    expect(hydrated.settings).toEqual({});
  });

  it('resolves updates with current settings after hydration', () => {
    const hydrated = hydrateSettings(initialSettingsState, defaultSettings);

    expect(resolveSettingsUpdate(hydrated, {})).toEqual({});
  });

  it('applies successful writes and clears prior errors', () => {
    const failed = applySettingsWriteFailure(
      hydrateSettings(initialSettingsState, defaultSettings),
    );

    const succeeded = applySettingsWriteSuccess(failed, {});

    expect(succeeded).toEqual({
      settings: {},
      error: null,
      hydrated: true,
    });
  });

  it('keeps prior settings and sets an error when writing fails', () => {
    const hydrated: SettingsState = hydrateSettings(initialSettingsState, {});

    const failed = applySettingsWriteFailure(hydrated);

    expect(failed).toEqual({
      settings: {},
      error: SETTINGS_WRITE_ERROR,
      hydrated: true,
    });
  });
});
