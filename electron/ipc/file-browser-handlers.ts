import { sendToMainWindow } from '../app/windows';
import { log } from '../logger';
import { fileIndex } from '../services/file-index';
import {
  downloadRemoteFile,
  listRemoteDirectory,
  moveRemoteFile,
  uploadRemoteFile,
} from '../session/remote-directory';
import { defineHandlers } from './define-handlers';
import { attempt, withConnection } from './results';

/** Uploads above this size are sent in chunks, and the server accepts one of those at a time. */
const LARGE_FILE_BYTES = 32_000;
const UPLOAD_SPACING_MS = 50;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const baseName = (path: string) => path.split('/').pop() || path;

function reportActivity(message: string): void {
  sendToMainWindow('file-browser-activity', message);
}

/** Report the start and outcome of an operation in the file browser's activity log. */
async function withActivity<T>(
  text: { start: string; done: (result: T) => string; failed: string },
  run: () => Promise<T>,
): Promise<T> {
  reportActivity(text.start);
  try {
    const result = await run();
    reportActivity(`✓ ${text.done(result)}`);
    return result;
  } catch (error) {
    reportActivity(`✗ ${text.failed}: ${error}`);
    throw error;
  }
}

export const fileBrowserHandlers = defineHandlers({
  'file-browser-init': () =>
    withConnection(async ({ rc }) => ({ folders: await rc.requestFolderRights() })),

  'file-browser-list': ({ path }: { path: string }) =>
    withConnection(async ({ rc }) => {
      const listing = await listRemoteDirectory(rc, path);
      fileIndex.indexFolder(path, listing.entries);
      return { path: listing.path, entries: listing.entries };
    }),

  'file-browser-download': ({ path, silent }: { path: string; silent?: boolean }) =>
    withConnection(async ({ rc }) => {
      const download = () => downloadRemoteFile(rc, path);
      const name = baseName(path);
      const data = silent
        ? await download()
        : await withActivity(
            {
              start: `Downloading ${name}...`,
              done: (content) => `Downloaded ${name} (${content.length} bytes)`,
              failed: 'Download failed',
            },
            download,
          );
      return { data: data.toString('base64'), size: data.length };
    }),

  'file-browser-upload': ({ path, data }: { path: string; data: string }) =>
    withConnection(async ({ rc }) => {
      const content = Buffer.from(data, 'base64');
      const name = baseName(path);
      await withActivity(
        {
          start: `Uploading ${name} (${content.length} bytes)...`,
          done: () => `Uploaded ${name}`,
          failed: 'Upload failed',
        },
        () => uploadRemoteFile(rc, path, content),
      );
      fileIndex.addFile(path, content.length);
    }),

  'file-browser-upload-batch': (request: {
    targetFolder: string;
    files: Array<{ name: string; data: string }>;
  }) =>
    withConnection(async ({ rc }) => {
      const folder = request.targetFolder.replace(/\/+$/, '');
      const total = request.files.length;
      const results = { uploaded: 0, failed: 0, errors: [] as string[] };

      for (const [index, file] of request.files.entries()) {
        const content = Buffer.from(file.data, 'base64');
        const path = folder ? `${folder}/${file.name}` : file.name;
        sendToMainWindow('file-browser-upload-progress', {
          current: index + 1,
          total,
          fileName: file.name,
        });

        while (rc.hasLargeUploadInProgress()) await delay(UPLOAD_SPACING_MS);

        const chunks = Math.ceil(content.length / LARGE_FILE_BYTES);
        const size = `${content.length} bytes${chunks > 1 ? `, ${chunks} chunks` : ''}`;
        try {
          await withActivity(
            {
              start: `Uploading ${file.name} (${size})...`,
              done: () => `Uploaded ${file.name}`,
              failed: `Failed: ${file.name}`,
            },
            () => uploadRemoteFile(rc, path, content),
          );
          fileIndex.addFile(path, content.length);
          results.uploaded++;
        } catch (error) {
          results.failed++;
          results.errors.push(`${file.name}: ${error}`);
        }
        if (index < total - 1) await delay(UPLOAD_SPACING_MS);
      }

      log(`[FileBrowser] Uploaded ${results.uploaded}/${total} files to ${folder || '/'}`);
      return { results };
    }),

  'file-browser-delete': ({ path }: { path: string }) =>
    withConnection(async ({ rc }) => {
      const name = baseName(path);
      await withActivity(
        { start: `Deleting ${name}...`, done: () => `Deleted ${name}`, failed: 'Delete failed' },
        async () => rc.deleteFile(path),
      );
      fileIndex.removeFile(path);
    }),

  'file-browser-rename': ({ oldPath, newPath }: { oldPath: string; newPath: string }) =>
    withConnection(async ({ rc }) => {
      const newName = baseName(newPath);
      await withActivity(
        {
          start: `Renaming ${baseName(oldPath)} → ${newName}...`,
          done: () => `Renamed to ${newName}`,
          failed: 'Rename failed',
        },
        async () => rc.renameFile(oldPath, newPath),
      );
      fileIndex.renameFile(oldPath, newPath);
    }),

  'file-browser-move': ({ oldPath, newPath }: { oldPath: string; newPath: string }) =>
    withConnection(async ({ rc }) => {
      const name = baseName(oldPath);
      const destination = newPath.slice(0, newPath.lastIndexOf('/')) || '/';
      await withActivity(
        {
          start: `Moving ${name} → ${destination}...`,
          done: () => `Moved ${name}`,
          failed: 'Move failed',
        },
        () => moveRemoteFile(rc, oldPath, newPath),
      );
      fileIndex.moveFile(oldPath, newPath);
    }),

  /** Every known path of a file name, from folders listed so far. */
  'file-index-find': ({ fileName }: { fileName: string }) =>
    attempt(() => ({ paths: fileIndex.getPathsForFile(fileName) })),
});
