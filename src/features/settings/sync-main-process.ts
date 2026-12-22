import { invoke } from '../../lib/ipc';
import type { AppSettings } from './app-settings';

async function attempt(label: string, call: () => Promise<unknown>): Promise<void> {
  try {
    await call();
  } catch (e) {
    console.error(`Failed to ${label}:`, e);
  }
}

/**
 * Forwards the settings the main process acts on. `previous` is what the dialog
 * opened with, so unchanged preferences are not re-sent. The nickname goes out
 * whenever it is set because accounts with community names need it re-applied.
 */
export async function syncSettingsToMainProcess(
  settings: AppSettings,
  previous: AppSettings | null,
): Promise<void> {
  const nickname = settings.nickname.trim();
  if (nickname) await attempt('set nickname', () => invoke('set-nickname', { nickname }));

  if (previous && settings.minimizeToTray !== previous.minimizeToTray) {
    await attempt('set minimize to tray', () =>
      invoke('set-minimize-to-tray', { enabled: settings.minimizeToTray }),
    );
  }
  if (previous && settings.pmNotifications !== previous.pmNotifications) {
    await attempt('set PM notifications', () =>
      invoke('set-pm-notifications', { enabled: settings.pmNotifications }),
    );
  }

  await attempt('set updater settings', () =>
    invoke('updater-set-settings', {
      autoDownload: settings.autoDownloadUpdates,
      checkOnStartup: settings.checkUpdatesOnStart,
    }),
  );
}
