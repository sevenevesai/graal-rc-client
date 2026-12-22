import { listRemoteDirectory } from '../session/remote-directory';
import { ESTIMATED_SCRIPT_BYTES, type FileSelection } from '../../shared/backup';
import { log } from '../logger';
import type { FileEntry, RCClient } from '../protocol/client/rc-client';
import type { BackupRun } from './backup-run';
import { createFileFilter, type FileFilter } from './file-filter';

const SCAN_CONCURRENCY = 20;

/** Assumed when a listing has no size for a file. */
const UNKNOWN_FILE_BYTES = 1024;

/** Paths of the files to download, by folder, in the order the folders were found. */
export type FilesByFolder = Map<string, string[]>;

/**
 * List every selected folder and, if asked to, what is below it. A selected folder is usually a
 * subfolder of another selected one as well, but is listed only once.
 */
export async function scanFolders(
  run: BackupRun,
  selection: FileSelection,
): Promise<FilesByFolder> {
  const { rc } = run.connection;
  const accepts = createFileFilter(selection.fileTypeFilter, selection.excludePatterns);
  const filesByFolder: FilesByFolder = new Map();
  const seen = new Set(selection.folders);
  const queue = [...seen];
  const otherFiles = run.totalFiles;
  let scannedFolders = 0;
  let fileCount = 0;

  while (queue.length > 0 && !run.isStopped()) {
    const batch = queue.splice(0, SCAN_CONCURRENCY);
    const listings = await Promise.all(batch.map((folder) => listFolder(rc, folder, accepts)));

    for (const [index, { files, subfolders }] of listings.entries()) {
      if (files.length > 0) {
        filesByFolder.set(
          batch[index],
          files.map((file) => file.path),
        );
      }
      fileCount += files.length;
      if (!selection.includeSubfolders) continue;
      for (const subfolder of subfolders) {
        if (seen.has(subfolder)) continue;
        seen.add(subfolder);
        queue.push(subfolder);
      }
    }

    scannedFolders += batch.length;
    run.totalFiles = otherFiles + fileCount;
    run.report('scanning', `Scanned ${scannedFolders} folders (${fileCount} files found)...`);
  }

  log(`[Backup] Scanned ${scannedFolders} folders, found ${fileCount} files`);
  return filesByFolder;
}

/** Count what a backup would take. Folders are listed one at a time to stay in the background. */
export async function estimateBackup(
  rc: RCClient,
  selection: FileSelection,
  scriptCount: number,
): Promise<{ files: number; size: number }> {
  const accepts = createFileFilter(selection.fileTypeFilter, selection.excludePatterns);
  let files = scriptCount;
  let size = scriptCount * ESTIMATED_SCRIPT_BYTES;

  // Iterating a Set also visits the subfolders added to it on the way.
  const folders = new Set(selection.folders);
  for (const folder of folders) {
    const listing = await listFolder(rc, folder, accepts);
    files += listing.files.length;
    for (const file of listing.files) size += file.size || UNKNOWN_FILE_BYTES;
    if (selection.includeSubfolders) listing.subfolders.forEach((path) => folders.add(path));
  }
  return { files, size };
}

interface FolderContents {
  readonly files: { readonly path: string; readonly size: number }[];
  readonly subfolders: string[];
}

/** A folder that can't be listed counts as empty, so one missing right doesn't end the backup. */
async function listFolder(
  rc: RCClient,
  folder: string,
  accepts: FileFilter,
): Promise<FolderContents> {
  const pathOf = (entry: FileEntry) => (folder ? `${folder}/${entry.name}` : entry.name);
  try {
    const { entries } = await listRemoteDirectory(rc, folder);
    return {
      files: entries
        .filter((entry) => !entry.isDirectory && accepts(pathOf(entry)))
        .map((entry) => ({ path: pathOf(entry), size: entry.size })),
      subfolders: entries.filter((entry) => entry.isDirectory).map(pathOf),
    };
  } catch (error) {
    log(`[Backup] Could not list ${folder}: ${error}`);
    return { files: [], subfolders: [] };
  }
}
