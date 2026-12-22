import type { MassPmHandling } from '../../../shared/preferences';
import { invoke } from '../../lib/ipc';

/** Persisted under one localStorage key; field names are part of that stored format. */
export interface AppSettings {
  timestampMessages: boolean;
  nickname: string;
  downloadFolder: string;
  logRcChat: boolean;
  logFolder: string;
  chatFontSize: number;
  minimizeToTray: boolean;
  /** Id from `EXTERNAL_EDITORS`, or '' for none. */
  externalEditor: string;
  /** Command to run when `externalEditor` is 'custom'. */
  externalEditorPath: string;
  massPmHandling: MassPmHandling;
  /** OS notification for an incoming PM while the window is unfocused. */
  pmNotifications: boolean;

  editorFontSize: number;
  editorTabSize: number;
  editorMinimap: boolean;
  editorLineNumbers: boolean;
  editorWordWrap: boolean;
  openScriptsInNewWindow: boolean;
  showScriptSaveToasts: boolean;

  checkUpdatesOnStart: boolean;
  autoDownloadUpdates: boolean;

  autoBackupServerOptions: boolean;
  autoBackupServerFlags: boolean;
  autoBackupFolderConfig: boolean;
  autoBackupPlayerProps: boolean;

  accentColor: string;
  uiFont: string;
  editorFontFamily: string;
  /** Percent, 70 to 100. */
  windowOpacity: number;

  themePreset: string;
  /** Theme colours are '' when unset, which falls back to the stylesheet default. */
  themeBackground: string;
  themeSurface: string;
  themeConsoleBg: string;
  themeTextPrimary: string;
  themeBorder: string;
  themeScrollbarThumb: string;

  customCssEnabled: boolean;

  /**
   * Capture raw player-property and server-flag packets for offline analysis.
   * Not exposed in the UI; set them in DevTools through the settings key.
   * Captures land in `<userData>/debug/{player-props,server-flags}/<server>/`.
   */
  debugCapturePlayerProps: boolean;
  debugCaptureServerFlags: boolean;

  /** Server path of the tileset image the level editor renders tiles from. */
  levelEditorTilesetPath: string;
  /** Extra local folder scanned for NPC images, in addition to the auto-detected client folder. */
  levelEditorExtraImagesFolder: string;
}

export type UpdateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;

export const EXTERNAL_EDITORS = [
  { id: '', label: 'None', command: '' },
  { id: 'code', label: 'VS Code', command: 'code' },
  { id: 'cursor', label: 'Cursor', command: 'cursor' },
  { id: 'zed', label: 'Zed', command: 'zed' },
  { id: 'webstorm', label: 'WebStorm', command: 'webstorm' },
  { id: 'idea', label: 'IntelliJ IDEA', command: 'idea' },
  { id: 'atom', label: 'Atom', command: 'atom' },
  { id: 'custom', label: 'Custom...', command: '' },
] as const;

export const DEFAULT_ACCENT = '#22c55e';

export const DEFAULT_SETTINGS: AppSettings = {
  timestampMessages: true,
  nickname: '',
  downloadFolder: '',
  logRcChat: false,
  logFolder: '',
  chatFontSize: 13,
  minimizeToTray: false,
  externalEditor: '',
  externalEditorPath: '',
  massPmHandling: 'allow',
  pmNotifications: true,
  editorFontSize: 14,
  editorTabSize: 4,
  editorMinimap: true,
  editorLineNumbers: true,
  editorWordWrap: false,
  openScriptsInNewWindow: false,
  showScriptSaveToasts: true,
  checkUpdatesOnStart: true,
  autoDownloadUpdates: false,
  autoBackupServerOptions: true,
  autoBackupServerFlags: true,
  autoBackupFolderConfig: true,
  autoBackupPlayerProps: true,
  accentColor: DEFAULT_ACCENT,
  uiFont: '',
  editorFontFamily: '',
  windowOpacity: 100,
  themePreset: 'default',
  themeBackground: '',
  themeSurface: '',
  themeConsoleBg: '',
  themeTextPrimary: '',
  themeBorder: '',
  themeScrollbarThumb: '',
  customCssEnabled: false,
  debugCapturePlayerProps: false,
  debugCaptureServerFlags: false,
  levelEditorTilesetPath: 'pics1.png',
  levelEditorExtraImagesFolder: '',
};

const SETTINGS_KEY = 'graal-rc-settings';

/** Stored values override the defaults field by field, so new settings need no migration. */
export function loadSettings(): AppSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

function darkenHex(hex: string, amount: number): string {
  const channel = (start: number) =>
    Math.max(0, parseInt(hex.slice(start, start + 2), 16) - amount)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

export function applyAccentColor(hex: string): void {
  const root = document.documentElement;
  if (hex === DEFAULT_ACCENT || !hex) {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-dark');
  } else {
    root.style.setProperty('--accent', hex);
    root.style.setProperty('--accent-dark', darkenHex(hex, 30));
  }
}

export function applyUiFont(font: string): void {
  document.documentElement.style.setProperty('--ui-font', font || "'Inter', system-ui, sans-serif");
}

export function applyWindowOpacity(opacity: number): void {
  invoke('set-window-opacity', { opacity: opacity / 100 }).catch((e) =>
    console.error('Failed to set window opacity:', e),
  );
}

/** Sets or clears each theme CSS variable; an empty value restores the stylesheet default. */
export function applyThemeVariables(variables: readonly (readonly [string, string])[]): void {
  const root = document.documentElement;
  for (const [property, value] of variables) {
    if (value) root.style.setProperty(property, value);
    else root.style.removeProperty(property);
  }
}

function applyThemeColors(s: AppSettings): void {
  applyThemeVariables([
    ['--bg', s.themeBackground],
    ['--surface', s.themeSurface],
    ['--console-bg', s.themeConsoleBg],
    ['--text-primary', s.themeTextPrimary],
    ['--border', s.themeBorder],
    ['--scrollbar-thumb', s.themeScrollbarThumb],
  ]);
}

export function applyAppearance(s: AppSettings): void {
  applyAccentColor(s.accentColor);
  applyUiFont(s.uiFont);
  applyWindowOpacity(s.windowOpacity);
  applyThemeColors(s);
}
