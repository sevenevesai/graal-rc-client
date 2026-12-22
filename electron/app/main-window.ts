import { BrowserWindow } from 'electron';
import { log } from '../logger';
import { instrumentWebContents } from '../perf/perf-session';
import { preferences } from '../session/preferences';
import { session } from '../session/state';
import { appLifecycle } from './lifecycle';
import { iconPath, loadRenderer, preloadPath } from './paths';
import { trackWindowState } from './window-state';
import { destroyPopups, windows } from './windows';

export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1000,
    height: 800,
    icon: iconPath(),
    // The renderer draws its own title bar, and unlocks resizing once the user is logged in.
    frame: false,
    resizable: false,
    webPreferences: { preload: preloadPath },
  });
  windows.main = window;
  window.setMenu(null);
  instrumentWebContents(window.webContents, 'main');
  if (process.env['VITE_DEV_SERVER_URL']) window.webContents.openDevTools();

  window.webContents.on('did-fail-load', (_event, code, description) => {
    log(`[MainWindow] Failed to load: ${code} ${description}`);
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    log(`[MainWindow] Renderer gone: ${details.reason} (exit code ${details.exitCode})`);
  });
  // The taskbar flashes for private messages until the user looks at the window.
  window.on('focus', () => window.flashFrame(false));

  const saveWindowState = trackWindowState(window);
  window.on('close', (event) => {
    saveWindowState();
    if (windows.closingPopup && !appLifecycle.quitting) {
      event.preventDefault();
      return;
    }
    if (preferences.minimizeToTray && session.current && !appLifecycle.quitting) {
      event.preventDefault();
      window.hide();
      return;
    }
    destroyPopups();
  });
  window.on('closed', () => {
    windows.main = null;
  });

  void loadRenderer(window);
  return window;
}
