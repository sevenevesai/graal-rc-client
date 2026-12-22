import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../../src/features/settings/app-settings';
import { tailscaleSetupPrompt } from '../../src/features/settings/tailscale-setup-prompt';

const STORAGE_KEY = 'graal-rc-settings';

function stubLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  return store;
}

describe('settings storage', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = stubLocalStorage();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('returns a copy, so callers cannot change the defaults', () => {
    loadSettings().nickname = 'changed';
    expect(DEFAULT_SETTINGS.nickname).toBe('');
  });

  it('lets stored values override defaults and keeps defaults for missing fields', () => {
    store.set(STORAGE_KEY, JSON.stringify({ nickname: 'player1', chatFontSize: 16 }));
    const loaded = loadSettings();
    expect(loaded.nickname).toBe('player1');
    expect(loaded.chatFontSize).toBe(16);
    expect(loaded.editorTabSize).toBe(DEFAULT_SETTINGS.editorTabSize);
  });

  it('falls back to the defaults when the stored value is corrupt', () => {
    store.set(STORAGE_KEY, '{not json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips through the graal-rc-settings key', () => {
    saveSettings({ ...DEFAULT_SETTINGS, accentColor: '#3b82f6' });
    expect(JSON.parse(store.get(STORAGE_KEY) ?? '{}')).toMatchObject({ accentColor: '#3b82f6' });
    expect(loadSettings().accentColor).toBe('#3b82f6');
  });
});

describe('tailscaleSetupPrompt', () => {
  it('ends with the URL for the configured port', () => {
    expect(tailscaleSetupPrompt(14851)).toContain('http://<that-hostname>:14851/');
  });
});
