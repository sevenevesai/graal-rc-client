import type { BrowserWindow } from 'electron';
import type { IpcEvents } from '../../shared/ipc-events';

export const windows: {
  main: BrowserWindow | null;
  /** Detached script editors, by popup id. */
  readonly popups: Map<string, BrowserWindow>;
  /**
   * Closing a frameless popup can also deliver close and quit events to the main window; these
   * two fields let those handlers tell that case from a real quit.
   */
  closingPopup: boolean;
  lastPopupClose: number;
} = {
  main: null,
  popups: new Map(),
  closingPopup: false,
  lastPopupClose: 0,
};

function sendTo<E extends keyof IpcEvents>(
  window: BrowserWindow | null | undefined,
  event: E,
  payload: IpcEvents[E],
): void {
  if (window && !window.isDestroyed()) window.webContents.send(event, payload);
}

export function sendToMainWindow<E extends keyof IpcEvents>(event: E, payload: IpcEvents[E]): void {
  sendTo(windows.main, event, payload);
}

export function focusMainWindow(): void {
  windows.main?.show();
  windows.main?.focus();
}

export function destroyPopups(): void {
  // destroy() rather than close(): close handlers would report unsaved edits to a dead session.
  for (const popup of windows.popups.values()) {
    if (!popup.isDestroyed()) popup.destroy();
  }
  windows.popups.clear();
}
