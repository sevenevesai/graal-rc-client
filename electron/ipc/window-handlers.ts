import { BrowserWindow, shell } from 'electron';
import { setTrayStatus } from '../app/tray';
import { restoreWindowState, stopTrackingWindowState } from '../app/window-state';
import { windows } from '../app/windows';
import { log } from '../logger';
import { defineHandlers } from './define-handlers';

/** URL schemes a link from server-provided text may open. Others can launch local programs. */
const EXTERNAL_SCHEMES = ['http:', 'https:'];

/** Below this the window is too faint to find again. */
const MIN_OPACITY = 0.5;

export const windowHandlers = defineHandlers({
  // These act on the window that asked, which may be a popup.
  'window-minimize': (_: undefined, event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  },
  'window-maximize': (_: undefined, event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window?.isMaximized()) window.unmaximize();
    else window?.maximize();
  },
  'window-close': (_: undefined, event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window && window !== windows.main) {
      windows.closingPopup = true;
      windows.lastPopupClose = Date.now();
    }
    window?.close();
  },

  'window-set-size': (size: { width: number; height: number; resizable?: boolean }) => {
    windows.main?.setSize(size.width, size.height);
    windows.main?.center();
    if (size.resizable !== undefined) windows.main?.setResizable(size.resizable);
  },
  'window-restore-state': (request: {
    serverName: string;
    defaultWidth: number;
    defaultHeight: number;
  }) => {
    if (!windows.main) return { restored: false };
    const defaults = { width: request.defaultWidth, height: request.defaultHeight };
    return { restored: restoreWindowState(windows.main, request.serverName, defaults) };
  },
  'window-clear-state-tracking': () => stopTrackingWindowState(windows.main),
  'get-main-window-bounds': () => windows.main?.getBounds() ?? null,
  'set-window-opacity': ({ opacity }: { opacity: number }) => {
    windows.main?.setOpacity(Math.max(MIN_OPACITY, Math.min(1, opacity)));
  },

  'update-tray-tooltip': (status: { serverName?: string; playerCount?: number }) =>
    setTrayStatus(status.serverName, status.playerCount),

  'open-external': async (url: string) => {
    const scheme = URL.canParse(url) ? new URL(url).protocol : null;
    if (scheme === null || !EXTERNAL_SCHEMES.includes(scheme)) {
      log(`[Window] Refused to open ${url}`);
      return;
    }
    await shell.openExternal(url);
  },
});
