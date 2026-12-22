import { invoke } from './ipc';

let styleElement: HTMLStyleElement | null = null;

const CSS_VARIABLES = [
  '--accent',
  '--accent-dark',
  '--bg',
  '--surface',
  '--surface-inset',
  '--console-bg',
  '--text-primary',
  '--text-secondary',
  '--border',
  '--border-input',
  '--hover',
  '--danger',
  '--success',
  '--warning',
  '--info',
  '--sidebar-bg',
  '--scrollbar-thumb',
  '--panel-radius',
  '--ui-font',
] as const;

/** Loads the user's stylesheet into the page. A missing file counts as success. */
export async function injectCustomCss(): Promise<{ ok: boolean; error?: string }> {
  try {
    const result = await invoke('custom-css-read');
    if (!result.success) return { ok: false, error: result.error };
    return result.data ? applyCustomCssContent(result.data) : { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export function applyCustomCssContent(css: string): { ok: boolean; error?: string } {
  if (styleElement) {
    styleElement.remove();
  }

  styleElement = document.createElement('style');
  styleElement.id = 'graal-rc-custom-css';

  try {
    styleElement.textContent = css;
    document.head.appendChild(styleElement);
    return { ok: true };
  } catch (err) {
    styleElement.remove();
    styleElement = null;
    return { ok: false, error: String(err) };
  }
}

export function removeCustomCss(): void {
  if (styleElement) {
    styleElement.remove();
    styleElement = null;
  }
}

/** The current theme variables as a stylesheet users can edit and load back as custom CSS. */
export function exportThemeVariables(): string {
  const root = document.documentElement;
  const computed = getComputedStyle(root);
  const isDark = root.classList.contains('dark');

  const variables = CSS_VARIABLES.map((name) => {
    const val = computed.getPropertyValue(name).trim();
    return val ? `    ${name}: ${val};` : null;
  }).filter(Boolean);

  const selector = isDark ? '.dark' : ':root';
  const date = new Date().toISOString().split('T')[0];

  return `/* Graal RC Theme Export - ${date} */\n\n${selector} {\n${variables.join('\n')}\n}\n`;
}
