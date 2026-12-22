import type { BrowserContext } from './types';

/** Each pane has its own accent, so it is clear which file system an action applies to. */
export const PANE_STYLES: Record<
  BrowserContext,
  { selectedRow: string; selectedText: string; folderIcon: string; input: string; tab: string }
> = {
  server: {
    selectedRow:
      'bg-primary/10 dark:bg-primary/20 ring-1 ring-primary/40 shadow-[0_0_8px_rgba(34,197,94,0.15)]',
    selectedText: 'text-primary font-medium',
    folderIcon: 'text-warning',
    input: 'border-primary',
    tab: 'bg-primary/10 text-primary font-medium',
  },
  local: {
    selectedRow:
      'bg-info/10 dark:bg-info/20 ring-1 ring-info/40 shadow-[0_0_8px_rgba(59,130,246,0.15)]',
    selectedText: 'text-info font-medium',
    folderIcon: 'text-info',
    input: 'border-info',
    tab: 'bg-info/10 text-info font-medium',
  },
};
