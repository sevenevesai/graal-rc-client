import { automationHandlers } from './automation-handlers';
import { backupHandlers } from './backup-handlers';
import { credentialHandlers } from './credential-handlers';
import { customCssHandlers } from './custom-css-handlers';
import { registerHandlers } from './define-handlers';
import { diagnosticsHandlers, logRendererErrors } from './diagnostics-handlers';
import { fileBrowserHandlers } from './file-browser-handlers';
import { fileDialogHandlers } from './file-dialog-handlers';
import { integrationHandlers } from './integration-handlers';
import { localFsHandlers } from './local-fs-handlers';
import { localImageHandlers } from './local-image-handlers';
import { playerHandlers } from './player-handlers';
import { popupHandlers } from './popup-handlers';
import { preferenceHandlers } from './preference-handlers';
import { restoreFilesHandlers } from './restore-files-handlers';
import { restoreScriptsHandlers } from './restore-scripts-handlers';
import { scriptHandlers } from './script-handlers';
import { serverConfigHandlers } from './server-config-handlers';
import { sessionHandlers } from './session-handlers';
import { syncHandlers } from './sync-handlers';
import { updaterHandlers } from './updater-handlers';
import { windowHandlers } from './window-handlers';

const handlers = {
  ...automationHandlers,
  ...backupHandlers,
  ...credentialHandlers,
  ...customCssHandlers,
  ...diagnosticsHandlers,
  ...fileBrowserHandlers,
  ...fileDialogHandlers,
  ...integrationHandlers,
  ...localFsHandlers,
  ...localImageHandlers,
  ...playerHandlers,
  ...popupHandlers,
  ...preferenceHandlers,
  ...restoreFilesHandlers,
  ...restoreScriptsHandlers,
  ...scriptHandlers,
  ...serverConfigHandlers,
  ...sessionHandlers,
  ...syncHandlers,
  ...updaterHandlers,
  ...windowHandlers,
};

/**
 * The request contract between renderer and main process, inferred from the handlers. The
 * renderer imports it as a type (see src/lib/ipc.ts), so changing a handler's argument or result
 * breaks every call site that no longer matches.
 */
export type IpcHandlers = typeof handlers;

export function registerIpc(): void {
  registerHandlers(handlers);
  logRendererErrors();
}
