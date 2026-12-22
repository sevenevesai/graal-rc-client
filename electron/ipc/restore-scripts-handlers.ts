import type { ScriptRestoreRequest } from '../../shared/backup';
import { sendToMainWindow } from '../app/windows';
import { CancellableTask } from '../backup/cancellable-task';
import { readScriptArchive } from '../backup/script-archive';
import { restoreScripts } from '../backup/script-restore';
import { chooseArchive } from '../backup/choose-archive';
import { defineHandlers } from './define-handlers';
import { attempt, withNpcServer } from './results';

const restore = new CancellableTask();

export const restoreScriptsHandlers = defineHandlers({
  'restore-select-archive': () => attempt(chooseArchive),

  'restore-validate-archive': ({ archivePath }: { archivePath: string }) =>
    attempt(() => ({ result: readScriptArchive(archivePath) })),

  'restore-scripts': (request: ScriptRestoreRequest) =>
    withNpcServer((_nc, connection) =>
      restore.run(async (signal) => ({
        results: await restoreScripts(connection, request, {
          signal,
          onProgress: (progress) => sendToMainWindow('restore-progress', progress),
        }),
      })),
    ),

  'restore-cancel': () => attempt(() => restore.cancel()),
});
