export interface FontOption {
  /** CSS font-family value; '' selects the app default. */
  readonly id: string;
  readonly label: string;
}

export const UI_FONTS: readonly FontOption[] = [
  { id: '', label: 'Default (Inter)' },
  { id: 'system-ui, sans-serif', label: 'System Default' },
  { id: "'Segoe UI', system-ui, sans-serif", label: 'Segoe UI' },
  { id: "'Arial', sans-serif", label: 'Arial' },
  { id: "'Verdana', sans-serif", label: 'Verdana' },
  { id: "'Tahoma', sans-serif", label: 'Tahoma' },
  { id: "'Calibri', sans-serif", label: 'Calibri' },
  { id: "'Trebuchet MS', sans-serif", label: 'Trebuchet MS' },
];

export const EDITOR_FONTS: readonly FontOption[] = [
  { id: '', label: 'Default (JetBrains Mono)' },
  { id: "'Consolas', monospace", label: 'Consolas' },
  { id: "'Cascadia Code', monospace", label: 'Cascadia Code' },
  { id: "'Courier New', monospace", label: 'Courier New' },
  { id: "'Lucida Console', monospace", label: 'Lucida Console' },
];

export const ACCENT_PRESETS = [
  { hex: '#22c55e', label: 'Green' },
  { hex: '#3b82f6', label: 'Blue' },
  { hex: '#8b5cf6', label: 'Purple' },
  { hex: '#f59e0b', label: 'Amber' },
  { hex: '#ef4444', label: 'Red' },
  { hex: '#ec4899', label: 'Pink' },
  { hex: '#06b6d4', label: 'Cyan' },
  { hex: '#f97316', label: 'Orange' },
] as const;

/** The six colour settings, the preset field that supplies each, and the CSS variable it drives. */
export const THEME_COLOR_FIELDS = [
  { setting: 'themeBackground', preset: 'bg', cssVar: '--bg', label: 'Background' },
  { setting: 'themeSurface', preset: 'surface', cssVar: '--surface', label: 'Surface' },
  { setting: 'themeConsoleBg', preset: 'consoleBg', cssVar: '--console-bg', label: 'Console' },
  { setting: 'themeTextPrimary', preset: 'textPrimary', cssVar: '--text-primary', label: 'Text' },
  { setting: 'themeBorder', preset: 'border', cssVar: '--border', label: 'Borders' },
  {
    setting: 'themeScrollbarThumb',
    preset: 'scrollbarThumb',
    cssVar: '--scrollbar-thumb',
    label: 'Scrollbar',
  },
] as const;

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
