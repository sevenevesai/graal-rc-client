import { app } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import type { UpdateState, UpdateStatus } from '../../shared/updater';
import { sendToMainWindow } from '../app/windows';
import { log } from '../logger';

const STARTUP_CHECK_DELAY_MS = 5000;

let state: UpdateState = {
  checking: false,
  available: false,
  downloading: false,
  downloaded: false,
  progress: 0,
  version: null,
  releaseNotes: null,
  error: null,
};

const settings = { autoDownload: false, checkOnStartup: true };

export function getUpdateStatus(): UpdateStatus {
  return { ...state, currentVersion: app.getVersion() };
}

function setState(change: Partial<UpdateState>): void {
  state = { ...state, ...change };
  sendToMainWindow('updater-status', getUpdateStatus());
}

/** Start the updater. Development builds have no update feed, so it stays idle there. */
export function initAutoUpdater(): void {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;
  autoUpdater.logger = {
    info: (message: string) => log(`[Updater] ${message}`),
    warn: (message: string) => log(`[Updater] WARN ${message}`),
    error: (message: string) => log(`[Updater] ERROR ${message}`),
  };

  autoUpdater.on('checking-for-update', () => setState({ checking: true, error: null }));
  autoUpdater.on('update-not-available', () => setState({ checking: false, available: false }));
  autoUpdater.on('update-available', (info) => {
    setState({
      checking: false,
      available: true,
      version: info.version,
      releaseNotes: releaseNotesText(info),
    });
    if (settings.autoDownload) void autoUpdater.downloadUpdate();
  });
  autoUpdater.on('download-progress', ({ percent }) =>
    setState({ downloading: true, progress: Math.round(percent) }),
  );
  autoUpdater.on('update-downloaded', () =>
    setState({ downloading: false, downloaded: true, progress: 100 }),
  );
  autoUpdater.on('error', (error) =>
    setState({ checking: false, downloading: false, error: error.message }),
  );

  // Late enough not to slow startup down, and to hear the renderer's `updater-set-settings` first.
  setTimeout(() => {
    if (!settings.checkOnStartup) return;
    autoUpdater
      .checkForUpdates()
      .catch((error: unknown) => log(`[Updater] Startup check failed: ${error}`));
  }, STARTUP_CHECK_DELAY_MS);
}

function releaseNotesText({ releaseNotes }: UpdateInfo): string | null {
  if (Array.isArray(releaseNotes)) return releaseNotes.map(({ note }) => note ?? '').join('\n');
  return releaseNotes ?? null;
}

export function configureUpdater(change: Partial<typeof settings>): void {
  if (change.autoDownload !== undefined) settings.autoDownload = change.autoDownload;
  if (change.checkOnStartup !== undefined) settings.checkOnStartup = change.checkOnStartup;
}

export async function checkForUpdates() {
  const currentVersion = app.getVersion();
  if (!app.isPackaged) return { available: false, version: currentVersion, currentVersion };
  const version = (await autoUpdater.checkForUpdates())?.updateInfo.version;
  return {
    available: version !== undefined && version !== currentVersion,
    version,
    currentVersion,
  };
}

export async function downloadUpdate(): Promise<void> {
  if (!app.isPackaged) throw new Error('Updates are disabled in development builds');
  if (!state.available) throw new Error('No update available');
  await autoUpdater.downloadUpdate();
}

export function installUpdate(): void {
  if (!state.downloaded) throw new Error('No update downloaded');
  autoUpdater.quitAndInstall(false, true);
}
