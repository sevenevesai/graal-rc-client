import { app, dialog, shell } from 'electron';
import path from 'node:path';
import type {
  BackupRequest,
  FileSelection,
  SnapshotArea,
  SnapshotRequest,
} from '../../shared/backup';
import { sendToMainWindow } from '../app/windows';
import { openSnapshotFolder } from '../backup/auto-snapshot';
import { loadBackupHistory } from '../backup/backup-history';
import { CancellableTask } from '../backup/cancellable-task';
import { isOfferedForBackup } from '../backup/file-filter';
import { estimateBackup } from '../backup/folder-scan';
import { runBackup } from '../backup/server-backup';
import { listSnapshots, readSnapshot } from '../backup/snapshot-restore';
import { defineHandlers } from './define-handlers';
import { attempt, withConnection } from './results';

const backup = new CancellableTask();

export const backupHandlers = defineHandlers({
  'file-browser-get-folders': () =>
    withConnection(async ({ rc }) => {
      const known = rc.getFolderRights();
      const folders = known.length > 0 ? known : await rc.requestFolderRights();
      return { folders: folders.filter(isOfferedForBackup) };
    }),

  'backup-get-history': () => attempt(async () => ({ history: await loadBackupHistory() })),

  'backup-get-default-path': () =>
    attempt(() => ({ path: path.join(app.getPath('documents'), 'GraalBackups') })),

  /** The path is null when the user closes the dialog. */
  'backup-browse-output': () =>
    attempt(async () => {
      const { filePaths } = await dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory'],
        title: 'Select Backup Output Folder',
      });
      return { path: filePaths[0] ?? null };
    }),

  'backup-open-folder': ({ path: folder }: { path: string }) =>
    attempt(async () => {
      const problem = await shell.openPath(folder);
      if (problem) throw new Error(problem);
    }),

  'backup-estimate': ({ scriptCount, ...selection }: FileSelection & { scriptCount: number }) =>
    withConnection(({ rc }) => estimateBackup(rc, selection, scriptCount)),

  'backup-start': (request: BackupRequest) =>
    withConnection((connection) =>
      backup.run((signal) =>
        runBackup(connection, request, {
          signal,
          onProgress: (progress) => sendToMainWindow('backup-progress', progress),
        }),
      ),
    ),

  'backup-cancel': () =>
    attempt(() => {
      backup.cancel();
      // Requests already sent have to finish first, which can take a while.
      sendToMainWindow('backup-progress', {
        phase: 'error',
        currentFile: 'Cancelling backup...',
        errors: ['Backup cancelled by user'],
      });
    }),

  /** Opens the server's snapshot folder when no area is given. */
  'backup-open-snapshot-folder': (request?: { area?: SnapshotArea; entity?: string }) =>
    withConnection(({ server }) => openSnapshotFolder(server.name, request?.area, request?.entity)),

  'backup-list-snapshots': ({ area, entity }: { area: SnapshotArea; entity?: string }) =>
    withConnection(async ({ server }) => ({
      listing: await listSnapshots(server.name, area, entity),
    })),

  'backup-read-snapshot': (request: SnapshotRequest) =>
    withConnection(async ({ server }) => ({ content: await readSnapshot(server.name, request) })),
});
