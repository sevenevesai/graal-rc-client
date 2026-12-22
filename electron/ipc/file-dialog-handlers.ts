import { dialog, shell } from 'electron';
import * as fs from 'node:fs';
import path from 'node:path';
import { windows } from '../app/windows';
import { Cancelled } from './cancelled';
import { defineHandlers } from './define-handlers';
import { attempt, failure } from './results';

const IMAGE_FILTER = { name: 'Images', extensions: ['png', 'gif', 'bmp', 'jpg', 'jpeg'] };

function chatLogLine(source: string, message: string, now: Date): string {
  const time = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `[${time}] ${source}: ${message}\n`;
}

export const fileDialogHandlers = defineHandlers({
  'select-folder': () => {
    const main = windows.main;
    if (!main) return failure('No window');
    return attempt(async () => {
      const result = await dialog.showOpenDialog(main, {
        properties: ['openDirectory'],
        title: 'Select Folder',
      });
      if (result.canceled || result.filePaths.length === 0) throw new Cancelled();
      return { data: result.filePaths[0] };
    });
  },

  /** Cancelling is reported as `cancelled: true` rather than as an error. */
  'select-image-file': async () => {
    const main = windows.main;
    if (!main) return failure('No window');
    try {
      main.focus();
      const result = await dialog.showOpenDialog(main, {
        properties: ['openFile'],
        filters: [IMAGE_FILTER],
        title: 'Select Tileset Image',
      });
      if (result.canceled || result.filePaths.length === 0) {
        return { success: false as const, cancelled: true };
      }
      const filePath = result.filePaths[0];
      const buf = await fs.promises.readFile(filePath);
      return {
        success: true as const,
        path: filePath,
        name: path.basename(filePath),
        data: buf.toString('base64'),
      };
    } catch (error) {
      return failure(error);
    }
  },

  /** Appends one line to `<channel>_<date>.log` in the user's chat log folder. */
  'log-chat-message': ({
    logFolder,
    source,
    message,
    channel,
  }: {
    logFolder: string;
    source: string;
    message: string;
    channel?: string;
  }) => {
    if (!logFolder) return failure('No log folder configured');
    return attempt(async () => {
      await fs.promises.mkdir(logFolder, { recursive: true });
      const now = new Date();
      const safeChannel = (channel || 'RC_Chat').replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `${safeChannel}_${now.toISOString().split('T')[0]}.log`;
      await fs.promises.appendFile(
        path.join(logFolder, fileName),
        chatLogLine(source, message, now),
        'utf8',
      );
    });
  },

  /** Saves into `downloadFolder` (asking before overwriting) or, without one, asks where to save. */
  'save-file-to-folder': ({
    fileName,
    data,
    downloadFolder,
    showInExplorer = true,
  }: {
    fileName: string;
    data: string;
    downloadFolder?: string;
    showInExplorer?: boolean;
  }) => {
    const main = windows.main;
    if (!main) return failure('No window');
    // Names come from the server, and one such as `..\\x.bat` would leave the folder.
    const safeName = path.basename(fileName);
    return attempt(async () => {
      let targetPath: string;
      if (downloadFolder) {
        await fs.promises.mkdir(downloadFolder, { recursive: true });
        targetPath = path.join(downloadFolder, safeName);
        if (fs.existsSync(targetPath)) {
          const answer = await dialog.showMessageBox(main, {
            type: 'question',
            buttons: ['Overwrite', 'Cancel'],
            defaultId: 0,
            title: 'File Exists',
            message: `"${safeName}" already exists in the download folder. Overwrite?`,
          });
          if (answer.response === 1) throw new Cancelled();
        }
      } else {
        const result = await dialog.showSaveDialog(main, {
          title: 'Save File',
          defaultPath: safeName,
          filters: [{ name: 'All Files', extensions: ['*'] }],
        });
        if (result.canceled || !result.filePath) throw new Cancelled();
        targetPath = result.filePath;
      }

      await fs.promises.writeFile(targetPath, Buffer.from(data, 'base64'));
      if (showInExplorer) shell.showItemInFolder(targetPath);
      return { path: targetPath };
    });
  },
});
