import { app, BrowserWindow, ipcMain } from 'electron';
import { appLifecycle } from './app/lifecycle';
import { createMainWindow } from './app/main-window';
import { createTray } from './app/tray';
import { focusMainWindow, windows } from './app/windows';
import { startApiServer, stopApiServer } from './integrations/mcp-api';
import { startMobileServer, stopMobileServer } from './integrations/mobile-api';
import { getMobileConfig } from './integrations/mobile-config';
import { registerIpc } from './ipc';
import { initLogger, log } from './logger';
import { initPerfSession, instrumentIpcMain } from './perf/perf-session';
import { initAutoUpdater } from './services/auto-updater';
import { preferences } from './session/preferences';
import { session } from './session/state';

const POPUP_CLOSE_GRACE_MS = 1000;

// Wraps ipcMain.handle, so it has to run before any handler is registered.
instrumentIpcMain(ipcMain);
registerIpc();

app.on('window-all-closed', () => {
  if (windows.main && !windows.main.isDestroyed()) return;
  if (windows.closingPopup || Date.now() - windows.lastPopupClose < POPUP_CLOSE_GRACE_MS) return;
  if (preferences.minimizeToTray && session.current) return;
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  else focusMainWindow();
});

app.on('before-quit', (event) => {
  const mainWindowOpen = windows.main !== null && !windows.main.isDestroyed();
  if (mainWindowOpen && windows.closingPopup && !appLifecycle.quitting) {
    event.preventDefault();
    return;
  }
  appLifecycle.quitting = true;
  void stopApiServer();
  void stopMobileServer();
});

void app.whenReady().then(async () => {
  initLogger(app.getPath('userData'));
  log(`[App] Started ${app.getName()} ${app.getVersion()} on ${process.platform}`);
  initPerfSession({ getServerName: () => session.current?.server.name ?? null });

  createMainWindow();
  createTray();
  initAutoUpdater();

  await startApiServer();
  if (getMobileConfig().enabled) {
    const { started, error } = await startMobileServer();
    if (!started) log(`[App] Mobile server did not start: ${error}`);
  }
});
