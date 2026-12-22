import { dialog, shell } from 'electron';
import type { FilesConfig, ScriptsConfig, SyncResult } from '../../shared/sync';
import { log } from '../logger';
import { openInEditor, type OpenInEditorRequest } from '../services/open-in-editor';
import type { SyncService } from '../services/sync-service';
import { isSyncExcludedFolder } from '../services/sync/folder-exclusions';
import { listRemoteDirectory } from '../session/remote-directory';
import { rootFolders } from '../session/server-folders';
import { getSavedWorkspace, saveWorkspace } from '../session/sync-workspaces';
import { ensureAutomationService, ensureSyncService, workspace } from '../session/workspace';
import { Cancelled } from './cancelled';
import { defineHandlers } from './define-handlers';
import { attempt, failure, withConnection, type Result } from './results';

const NOT_CONFIGURED = {
  scripts: 'Scripts not configured',
  files: 'Files not configured',
};

/** Run on script sync or file sync, refused until the user has set that one up. */
async function withSync<Area extends 'scripts' | 'files', T extends object | void>(
  area: Area,
  run: (sync: SyncService[Area]) => T | Promise<T>,
): Promise<Result<T>> {
  const sync = workspace.sync?.[area];
  if (!sync?.getConfig()) return failure(NOT_CONFIGURED[area]);
  return attempt(() => run(sync));
}

/** `withSync` for downloads. A sync that could not run at all is reported as a failure. */
async function downloadWith<Area extends 'scripts' | 'files'>(
  area: Area,
  run: (sync: SyncService[Area]) => Promise<SyncResult>,
): Promise<Result<{ result: SyncResult }>> {
  const outcome = await withSync(area, async (sync) => ({ result: await run(sync) }));
  if (outcome.success && !outcome.result.success) {
    return failure(outcome.result.errors.join('; '));
  }
  return outcome;
}

export const syncHandlers = defineHandlers({
  'sync-scripts-setup': ({ workspacePath }: { workspacePath: string }) =>
    withConnection((connection) => {
      ensureSyncService(connection).scripts.setup(workspacePath);
      ensureAutomationService(connection, workspacePath);
    }),
  'sync-scripts-enable': () => downloadWith('scripts', (scripts) => scripts.enable()),
  'sync-scripts-disable': () => withSync('scripts', (scripts) => scripts.disable()),
  'sync-scripts-resume': () => withSync('scripts', (scripts) => scripts.resume()),
  'sync-scripts-refresh': () => downloadWith('scripts', (scripts) => scripts.refresh()),
  'sync-scripts-recheck-access': () =>
    downloadWith('scripts', (scripts) => scripts.recheckAccess()),
  'sync-scripts-status': () =>
    withConnection((connection) => ({
      status: ensureSyncService(connection).scripts.getStatus(),
    })),
  'sync-scripts-config': () =>
    withConnection(() => ({ config: workspace.sync?.scripts.getConfig() ?? null })),
  'sync-scripts-update-config': (changes: Partial<ScriptsConfig>) =>
    withSync('scripts', (scripts) => scripts.updateConfig(changes)),

  'sync-files-setup': (request: { workspacePath: string; selectedFolders: string[] }) =>
    withConnection((connection) => {
      ensureSyncService(connection).files.setup(request.workspacePath, request.selectedFolders);
      // Files may live in another folder than scripts. Hooks and git then stay with the scripts.
      if (!workspace.automation) ensureAutomationService(connection, request.workspacePath);
    }),
  'sync-files-enable': () => downloadWith('files', (files) => files.enable()),
  'sync-files-disable': () => withSync('files', (files) => files.disable()),
  'sync-files-resume': () => withSync('files', (files) => files.resume()),
  'sync-files-refresh': () => downloadWith('files', (files) => files.refresh()),
  'sync-files-status': () =>
    withConnection((connection) => ({ status: ensureSyncService(connection).files.getStatus() })),
  'sync-files-config': () =>
    withConnection(() => ({ config: workspace.sync?.files.getConfig() ?? null })),
  'sync-files-update-config': (changes: Partial<FilesConfig>) =>
    withSync('files', (files) => files.updateConfig(changes)),

  'sync-browse-workspace': () =>
    attempt(async () => {
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory'],
        title: 'Select Sync Workspace Folder',
      });
      if (result.canceled || result.filePaths.length === 0) throw new Cancelled();
      return { path: result.filePaths[0] };
    }),
  'sync-open-workspace': ({ path }: { path: string }) =>
    attempt(async () => {
      const error = await shell.openPath(path);
      if (error) throw new Error(error);
    }),
  'sync-open-in-editor': (request: OpenInEditorRequest) => attempt(() => openInEditor(request)),

  /** Top-level server folders that file sync can use. */
  'sync-get-server-folders': () =>
    withConnection(async ({ rc }) => {
      if (!workspace.serverFolders?.length) {
        workspace.serverFolders = rootFolders(await rc.requestFolderRights());
        log(`[Sync] The account can see ${workspace.serverFolders.length} server folders`);
      }
      return { folders: workspace.serverFolders.filter((name) => !isSyncExcludedFolder(name)) };
    }),
  'sync-get-subfolders': ({ folder }: { folder: string }) =>
    withConnection(async ({ rc }) => {
      const { entries } = await listRemoteDirectory(rc, folder);
      const subfolders = entries
        .filter((entry) => entry.isDirectory && !isSyncExcludedFolder(entry.name))
        .map((entry) => `${folder}/${entry.name}`)
        .sort();
      return { subfolders };
    }),

  'sync-save-workspace': (request: { serverName: string; workspacePath: string }) =>
    saveWorkspace(request.serverName, request.workspacePath),
  /** Load the workspace last used for this server, without starting any watcher. */
  'sync-auto-initialize': ({ serverName }: { serverName: string }) =>
    withConnection((connection) => {
      const workspacePath = getSavedWorkspace(serverName);
      if (!workspacePath) throw new Error('No saved workspace found');
      const { scripts, files } = ensureSyncService(connection).restore(workspacePath);
      saveWorkspace(serverName, workspacePath);
      return { workspacePath, scriptsEnabled: scripts.isEnabled, filesEnabled: files.isEnabled };
    }),
});
