import type { ArchiveFolder, ExcludedFolder, FileArchive } from '../../shared/backup';
import { log } from '../logger';
import { ArchiveError, openArchive, type ArchiveFile } from './archive';
import { isLogFolder } from './file-filter';

/** Folder of a backup that holds the server's files. Paths on the server don't have it. */
export const ARCHIVE_FILES_FOLDER = 'files';

/** The client uploads larger files in chunks. */
export const LARGE_FILE_BYTES = 32_000;

/** Never restored, at any depth: overwriting live accounts or databases loses player data. */
const SENSITIVE_FOLDERS = new Set(['account', 'accounts', 'database', 'databases', 'db']);

/** Not restored when near the top level: scripts have their own restore, logs only grow. */
const PROTECTED_FOLDERS = new Set(['scriptfiles', 'weapons', 'npcs', 'scripts', 'classes']);
/** How deep protected folders are looked for: the backup's own folder plus the server's root. */
const PROTECTED_DEPTH = 2;

/** Why a file of an archive may not be uploaded, or null when it may. */
export function findExclusion(path: string): { folder: string; reason: string } | null {
  const segments = path.split('/').filter(Boolean);

  const sensitive = segments.find((segment) => SENSITIVE_FOLDERS.has(segment.toLowerCase()));
  if (sensitive) return { folder: sensitive, reason: 'Protected folder (sensitive data)' };

  for (const folder of segments.slice(0, PROTECTED_DEPTH)) {
    if (PROTECTED_FOLDERS.has(folder.toLowerCase())) return { folder, reason: 'Protected folder' };
    if (isLogFolder(folder)) return { folder, reason: 'Log folder' };
  }
  return null;
}

/** List what a backup archive can restore, and what it will leave out. */
export function readFileArchive(archivePath: string): FileArchive {
  const folders = new Map<string, ArchiveFolder>();
  const excludedFolders = new Map<string, ExcludedFolder>();
  const warnings: string[] = [];
  let totalFiles = 0;
  let totalExcluded = 0;
  let totalLargeFiles = 0;

  for (const { path, folder, name, size } of openArchive(archivePath)) {
    if (folder === '') {
      warnings.push(`Skipping root-level file: ${path}`);
      continue;
    }
    const exclusion = findExclusion(path);
    if (exclusion) {
      const fileCount = (excludedFolders.get(exclusion.folder)?.fileCount ?? 0) + 1;
      excludedFolders.set(exclusion.folder, {
        path: exclusion.folder,
        reason: exclusion.reason,
        fileCount,
      });
      totalExcluded++;
      continue;
    }
    const contents = folders.get(folder) ?? { path: folder, files: [] };
    folders.set(folder, contents);
    contents.files.push({ path, name, size });
    totalFiles++;
    if (size > LARGE_FILE_BYTES) totalLargeFiles++;
  }

  if (totalFiles === 0) {
    throw new ArchiveError(
      totalExcluded > 0
        ? `All ${totalExcluded} files are in protected folders and cannot be restored`
        : 'No files found in archive',
    );
  }
  log(`[RestoreFiles] ${archivePath}: ${totalFiles} files, ${totalExcluded} excluded`);
  const byPath = (a: { path: string }, b: { path: string }) => a.path.localeCompare(b.path);
  return {
    folders: [...folders.values()].sort(byPath),
    excludedFolders: [...excludedFolders.values()].sort(byPath),
    totalFiles,
    totalExcluded,
    totalLargeFiles,
    warnings,
  };
}

export interface RestorableFolder {
  readonly serverFolder: string;
  readonly files: { readonly serverPath: string; readonly content: ArchiveFile }[];
}

/** The selected folders with the server paths their files belong to, in archive order. */
export function selectFolders(
  archivePath: string,
  selectedFolders: readonly string[],
): RestorableFolder[] {
  const selected = new Set(selectedFolders);
  const folders = new Map<string, RestorableFolder>();
  for (const file of openArchive(archivePath)) {
    if (file.folder === '' || !selected.has(file.folder) || findExclusion(file.path)) continue;
    const serverPath = toServerPath(file.path);
    const folder = folders.get(file.folder) ?? {
      serverFolder: serverPath.slice(0, Math.max(0, serverPath.lastIndexOf('/'))),
      files: [],
    };
    folders.set(file.folder, folder);
    folder.files.push({ serverPath, content: file });
  }
  return [...folders.values()];
}

function toServerPath(path: string): string {
  const prefix = `${ARCHIVE_FILES_FOLDER}/`;
  return path.startsWith(prefix) ? path.slice(prefix.length) : path;
}
