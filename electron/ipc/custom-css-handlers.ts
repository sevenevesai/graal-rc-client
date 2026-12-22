import { app, dialog, shell } from 'electron';
import * as fs from 'node:fs';
import path from 'node:path';
import { sendToMainWindow, windows } from '../app/windows';
import { log } from '../logger';
import { CUSTOM_CSS_TEMPLATE } from '../services/custom-css-template';
import { Cancelled } from './cancelled';
import { defineHandlers } from './define-handlers';
import { attempt, failure } from './results';

const WATCH_DEBOUNCE_MS = 150;

const customCssPath = () => path.join(app.getPath('userData'), 'custom.css');

let watcher: fs.FSWatcher | null = null;

function stopWatching(): void {
  watcher?.close();
  watcher = null;
}

export const customCssHandlers = defineHandlers({
  /** `data` is null when the user has no custom stylesheet yet. */
  'custom-css-read': () =>
    attempt(async () => {
      const cssPath = customCssPath();
      const data = fs.existsSync(cssPath) ? await fs.promises.readFile(cssPath, 'utf-8') : null;
      return { data, path: cssPath };
    }),

  'custom-css-get-path': () => ({ success: true as const, data: customCssPath() }),

  'custom-css-ensure-template': () =>
    attempt(async () => {
      const cssPath = customCssPath();
      const created = !fs.existsSync(cssPath);
      if (created) await fs.promises.writeFile(cssPath, CUSTOM_CSS_TEMPLATE, 'utf-8');
      return { created };
    }),

  'custom-css-save': ({ content }: { content: string }) =>
    attempt(() => fs.promises.writeFile(customCssPath(), content, 'utf-8')),

  /** Asks where to export; the file itself is written by `custom-css-save-export`. */
  'custom-css-export-theme': () => {
    const main = windows.main;
    if (!main) return failure('No window');
    return attempt(async () => {
      const result = await dialog.showSaveDialog(main, {
        title: 'Export Theme',
        defaultPath: 'my-theme.css',
        filters: [{ name: 'CSS Files', extensions: ['css'] }],
      });
      if (result.canceled || !result.filePath) throw new Cancelled();
      return { data: result.filePath };
    });
  },

  'custom-css-save-export': ({ filePath, content }: { filePath: string; content: string }) =>
    attempt(async () => {
      await fs.promises.writeFile(filePath, content, 'utf-8');
      shell.showItemInFolder(filePath);
    }),

  'custom-css-start-watching': () =>
    attempt(() => {
      stopWatching();
      const cssPath = customCssPath();
      if (!fs.existsSync(cssPath)) return { watching: false };

      let debounce: NodeJS.Timeout | null = null;
      watcher = fs.watch(cssPath, (eventType) => {
        if (eventType !== 'change') return;
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(async () => {
          try {
            const content = await fs.promises.readFile(cssPath, 'utf-8');
            sendToMainWindow('custom-css-changed', { content });
          } catch (error) {
            log(`[CustomCSS] Could not read the file after a change: ${error}`);
          }
        }, WATCH_DEBOUNCE_MS);
      });
      return { watching: true };
    }),

  'custom-css-stop-watching': () => {
    stopWatching();
    return { success: true as const };
  },
});
