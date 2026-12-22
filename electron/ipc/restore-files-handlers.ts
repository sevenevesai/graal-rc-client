import type { FileRestoreRequest } from '../../shared/backup';
import { sendToMainWindow } from '../app/windows';
import { CancellableTask } from '../backup/cancellable-task';
import { chooseArchive } from '../backup/choose-archive';
import { readFileArchive } from '../backup/file-archive';
import { restoreFiles } from '../backup/file-restore';
import { defineHandlers } from './define-handlers';
import { attempt, withConnection } from './results';

const restore = new CancellableTask();

export const restoreFilesHandlers = defineHandlers({
  'restore-files-select-archive': () => attempt(chooseArchive),

  'restore-files-validate-archive': ({ archivePath }: { archivePath: string }) =>
    attempt(() => ({ result: readFileArchive(archivePath) })),

  'restore-files-restore': (request: FileRestoreRequest) =>
    withConnection((connection) =>
      restore.run(async (signal) => ({
        results: await restoreFiles(connection, request, {
          signal,
          onProgress: (progress) => sendToMainWindow('restore-files-progress', progress),
        }),
      })),
    ),

  'restore-files-cancel': () => attempt(() => restore.cancel()),
});
