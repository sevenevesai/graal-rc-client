import { app } from 'electron';
import {
  checkForUpdates,
  configureUpdater,
  downloadUpdate,
  getUpdateStatus,
  installUpdate,
} from '../services/auto-updater';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

export const updaterHandlers = defineHandlers({
  'get-app-version': () => app.getVersion(),
  'updater-get-state': () => getUpdateStatus(),
  'updater-check': () => attempt(checkForUpdates),
  'updater-download': () => attempt(downloadUpdate),
  'updater-install': () => attempt(installUpdate),
  'updater-set-settings': (settings: { autoDownload?: boolean; checkOnStartup?: boolean }) =>
    configureUpdater(settings),
});
