export interface ThemePreset {
  readonly id: string;
  readonly name: string;
  readonly swatches: readonly [string, string, string, string];
  readonly variables: Readonly<{
    accent: string;
    accentDark: string;
    bg: string;
    surface: string;
    consoleBg: string;
    textPrimary: string;
    textSecondary: string;
    border: string;
    scrollbarThumb: string;
  }>;
  readonly mode: 'dark' | 'light';
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'default',
    name: 'Default',
    swatches: ['#22c55e', '#0f172a', '#1e293b', '#e2e8f0'],
    variables: {
      accent: '',
      accentDark: '',
      bg: '',
      surface: '',
      consoleBg: '',
      textPrimary: '',
      textSecondary: '',
      border: '',
      scrollbarThumb: '',
    },
    mode: 'dark',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    swatches: ['#6366f1', '#0a0e1a', '#151b2e', '#c7d2fe'],
    variables: {
      accent: '#6366f1',
      accentDark: '#4f46e5',
      bg: '#0a0e1a',
      surface: '#151b2e',
      consoleBg: '#060810',
      textPrimary: '#c7d2fe',
      textSecondary: '#818cf8',
      border: '#1e2744',
      scrollbarThumb: '#2e3a5c',
    },
    mode: 'dark',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    swatches: ['#d946a8', '#fef7fb', '#ffffff', '#3b0d1e'],
    variables: {
      accent: '#d946a8',
      accentDark: '#b8338c',
      bg: '#fef7fb',
      surface: '#ffffff',
      consoleBg: '#1a0a12',
      textPrimary: '#3b0d1e',
      textSecondary: '#8c4664',
      border: '#f3d5e3',
      scrollbarThumb: '#d4a0b8',
    },
    mode: 'light',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    swatches: ['#06b6d4', '#0c1929', '#132f4c', '#b2f5ea'],
    variables: {
      accent: '#06b6d4',
      accentDark: '#0891b2',
      bg: '#0c1929',
      surface: '#132f4c',
      consoleBg: '#060f1a',
      textPrimary: '#b2f5ea',
      textSecondary: '#67e8f9',
      border: '#1a3a5c',
      scrollbarThumb: '#1e4d6e',
    },
    mode: 'dark',
  },
  {
    id: 'monokai',
    name: 'Monokai',
    swatches: ['#a6e22e', '#272822', '#3e3d32', '#f8f8f2'],
    variables: {
      accent: '#a6e22e',
      accentDark: '#8bc414',
      bg: '#272822',
      surface: '#3e3d32',
      consoleBg: '#1e1f1c',
      textPrimary: '#f8f8f2',
      textSecondary: '#75715e',
      border: '#49483e',
      scrollbarThumb: '#5b5a4f',
    },
    mode: 'dark',
  },
  {
    id: 'nord',
    name: 'Nord',
    swatches: ['#88c0d0', '#2e3440', '#3b4252', '#eceff4'],
    variables: {
      accent: '#88c0d0',
      accentDark: '#5e81ac',
      bg: '#2e3440',
      surface: '#3b4252',
      consoleBg: '#242933',
      textPrimary: '#eceff4',
      textSecondary: '#81a1c1',
      border: '#434c5e',
      scrollbarThumb: '#4c566a',
    },
    mode: 'dark',
  },
  {
    id: 'solarized',
    name: 'Solarized',
    swatches: ['#b58900', '#002b36', '#073642', '#839496'],
    variables: {
      accent: '#b58900',
      accentDark: '#906e00',
      bg: '#002b36',
      surface: '#073642',
      consoleBg: '#001f27',
      textPrimary: '#839496',
      textSecondary: '#586e75',
      border: '#0a4a58',
      scrollbarThumb: '#2a6270',
    },
    mode: 'dark',
  },
  {
    id: 'dracula',
    name: 'Dracula',
    swatches: ['#bd93f9', '#282a36', '#44475a', '#f8f8f2'],
    variables: {
      accent: '#bd93f9',
      accentDark: '#9b6dff',
      bg: '#282a36',
      surface: '#44475a',
      consoleBg: '#1e1f29',
      textPrimary: '#f8f8f2',
      textSecondary: '#6272a4',
      border: '#555870',
      scrollbarThumb: '#565970',
    },
    mode: 'dark',
  },
] as const;
