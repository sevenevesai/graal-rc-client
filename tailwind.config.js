/**
 * Colours resolve through CSS variables (defined in src/styles/tailwind.css) so theme presets,
 * the accent colour and user custom CSS all restyle the app at runtime.
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'selector',
  theme: {
    extend: {
      colors: {
        primary: 'var(--accent, #22c55e)',
        'primary-dark': 'var(--accent-dark, #16a34a)',
        'background-light': 'var(--bg, #f3f4f6)',
        'background-dark': 'var(--bg, #0f172a)',
        'surface-light': 'var(--surface, #ffffff)',
        'surface-dark': 'var(--surface, #1e293b)',
        'inset-light': 'var(--surface-inset, #f3f4f6)',
        'inset-dark': 'var(--surface-inset, #334155)',
        'hover-light': 'var(--hover, #f3f4f6)',
        'hover-dark': 'var(--hover, #334155)',
        'console-bg': 'var(--console-bg, #111111)',
        'theme-text': 'var(--text-primary)',
        'theme-muted': 'var(--text-secondary)',
        'theme-border': 'var(--border)',
        'input-light': 'var(--border-input, #d1d5db)',
        'input-dark': 'var(--border-input, #475569)',
        danger: 'var(--danger, #dc2626)',
        success: 'var(--success, #16a34a)',
        warning: 'var(--warning, #d97706)',
        info: 'var(--info, #2563eb)',
      },
      fontFamily: {
        display: ["'Orbitron'", 'sans-serif'],
        body: ["var(--ui-font, 'Inter')", 'sans-serif'],
        mono: ["'Roboto Mono'", 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
      },
    },
  },
  plugins: [],
};
