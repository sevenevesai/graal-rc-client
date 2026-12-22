import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { log } from '../logger';

export interface IndexedFile {
  name: string;
  fullPath: string;
  folder: string;
  size: number;
  modTime: number;
}

interface PersistedIndex {
  version: number;
  serverId: string;
  lastUpdated: number;
  indexedFolders: string[];
  files: IndexedFile[];
}

const INDEX_VERSION = 1;

function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/+$/, '');
}

function splitPath(fullPath: string): { folder: string; name: string } {
  const normalized = normalizePath(fullPath);
  const lastSlash = normalized.lastIndexOf('/');
  if (lastSlash === -1) return { folder: '', name: normalized };
  return { folder: normalized.slice(0, lastSlash), name: normalized.slice(lastSlash + 1) };
}

/**
 * Index of the server files seen so far, for finding where a file name lives (a name can exist in
 * several folders). It fills as folders are browsed, follows uploads, renames, moves and
 * deletes, and is saved per server so the next session starts warm.
 */
class FileIndexService {
  /** Lowercase file name to every indexed file with that name. */
  private filesByName = new Map<string, IndexedFile[]>();
  private filesByFolder = new Map<string, IndexedFile[]>();
  private indexedFolders = new Set<string>();
  private serverId: string | null = null;
  private lastUpdated = 0;
  private isDirty = false;

  /** Select the server this index belongs to and load its saved index, if any. */
  async initialize(serverHost: string, serverPort: number): Promise<void> {
    this.serverId = `${serverHost}:${serverPort}`.replace(/[^a-zA-Z0-9.-]/g, '_');
    log(`[FileIndex] Initializing for server: ${this.serverId}`);
    await this.loadFromDisk();
  }

  clear(): void {
    this.filesByName.clear();
    this.filesByFolder.clear();
    this.indexedFolders.clear();
    this.lastUpdated = 0;
    this.isDirty = false;
    log('[FileIndex] Index cleared');
  }

  /** Replace a folder's entries with the files of a fresh listing; directories are skipped. */
  indexFolder(
    folderPath: string,
    files: Array<{ name: string; size: number; modTime: number; isDirectory: boolean }>,
  ): void {
    const folder = normalizePath(folderPath);
    this.removeFolder(folder);

    const entries: IndexedFile[] = [];
    for (const file of files) {
      if (file.isDirectory) continue;
      const entry: IndexedFile = {
        name: file.name,
        fullPath: folder ? `${folder}/${file.name}` : file.name,
        folder,
        size: file.size,
        modTime: file.modTime,
      };
      entries.push(entry);
      this.addToNameIndex(entry);
    }

    this.filesByFolder.set(folder, entries);
    this.indexedFolders.add(folder);
    this.touch();
    log(`[FileIndex] Indexed ${entries.length} files in: ${folder || '(root)'}`);
  }

  addFile(fullPath: string, size = 0, modTime = Date.now()): void {
    const { folder, name } = splitPath(fullPath);
    const entry: IndexedFile = { name, fullPath: normalizePath(fullPath), folder, size, modTime };

    this.removeFromNameIndex(entry.fullPath, name);
    this.addToNameIndex(entry);

    const inFolder = (this.filesByFolder.get(folder) ?? []).filter((f) => f.name !== name);
    inFolder.push(entry);
    this.filesByFolder.set(folder, inFolder);
    this.touch();
    log(`[FileIndex] Added file: ${fullPath}`);
  }

  removeFile(fullPath: string): void {
    const normalized = normalizePath(fullPath);
    const { folder, name } = splitPath(normalized);

    this.removeFromNameIndex(normalized, name);
    const inFolder = this.filesByFolder.get(folder);
    if (inFolder) {
      this.filesByFolder.set(
        folder,
        inFolder.filter((f) => f.fullPath !== normalized),
      );
    }
    this.touch();
    log(`[FileIndex] Removed file: ${fullPath}`);
  }

  /** A rename is a move within the same folder. */
  moveFile(oldPath: string, newPath: string): void {
    const oldNormalized = normalizePath(oldPath);
    const oldEntry = this.getPathsForFile(splitPath(oldNormalized).name).find(
      (f) => f.fullPath === oldNormalized,
    );
    this.removeFile(oldNormalized);
    this.addFile(newPath, oldEntry?.size ?? 0, oldEntry?.modTime ?? Date.now());
    log(`[FileIndex] Moved file: ${oldPath} -> ${newPath}`);
  }

  renameFile(oldPath: string, newPath: string): void {
    this.moveFile(oldPath, newPath);
  }

  /** Every indexed file with this name, case-insensitive. */
  getPathsForFile(fileName: string): IndexedFile[] {
    return this.filesByName.get(fileName.toLowerCase()) ?? [];
  }

  async saveToDisk(): Promise<void> {
    if (!this.serverId || !this.isDirty) return;
    try {
      const indexPath = this.indexPath();
      await fs.promises.mkdir(path.dirname(indexPath), { recursive: true });
      const data: PersistedIndex = {
        version: INDEX_VERSION,
        serverId: this.serverId,
        lastUpdated: this.lastUpdated,
        indexedFolders: [...this.indexedFolders],
        files: [...this.filesByName.values()].flat(),
      };
      await fs.promises.writeFile(indexPath, JSON.stringify(data), 'utf8');
      this.isDirty = false;
      log(`[FileIndex] Saved to disk: ${data.files.length} files`);
    } catch (error) {
      log(`[FileIndex] Failed to save: ${error}`);
    }
  }

  private touch(): void {
    this.lastUpdated = Date.now();
    this.isDirty = true;
  }

  private addToNameIndex(entry: IndexedFile): void {
    const key = entry.name.toLowerCase();
    const entries = this.filesByName.get(key) ?? [];
    entries.push(entry);
    this.filesByName.set(key, entries);
  }

  private removeFromNameIndex(fullPath: string, name: string): void {
    const key = name.toLowerCase();
    const remaining = (this.filesByName.get(key) ?? []).filter((f) => f.fullPath !== fullPath);
    if (remaining.length > 0) this.filesByName.set(key, remaining);
    else this.filesByName.delete(key);
  }

  private removeFolder(folder: string): void {
    for (const file of this.filesByFolder.get(folder) ?? []) {
      this.removeFromNameIndex(file.fullPath, file.name);
    }
    this.filesByFolder.delete(folder);
  }

  private async loadFromDisk(): Promise<void> {
    if (!this.serverId) return;
    try {
      const indexPath = this.indexPath();
      if (!fs.existsSync(indexPath)) {
        log('[FileIndex] No cached index found');
        return;
      }
      const data = JSON.parse(await fs.promises.readFile(indexPath, 'utf8')) as PersistedIndex;
      if (data.version !== INDEX_VERSION || data.serverId !== this.serverId) {
        log('[FileIndex] Cached index version mismatch, ignoring');
        return;
      }

      this.clear();
      for (const folder of data.indexedFolders ?? []) this.indexedFolders.add(folder);
      for (const file of data.files ?? []) {
        const entry: IndexedFile = {
          name: file.name,
          fullPath: file.fullPath,
          folder: file.folder,
          size: file.size || 0,
          modTime: file.modTime || 0,
        };
        this.addToNameIndex(entry);
        const inFolder = this.filesByFolder.get(entry.folder) ?? [];
        inFolder.push(entry);
        this.filesByFolder.set(entry.folder, inFolder);
      }
      this.lastUpdated = data.lastUpdated || Date.now();
      log(
        `[FileIndex] Loaded from disk: ${data.files?.length ?? 0} files in ${this.indexedFolders.size} folders`,
      );
    } catch (error) {
      log(`[FileIndex] Failed to load from disk: ${error}`);
    }
  }

  private indexPath(): string {
    return path.join(app.getPath('userData'), 'file-indexes', `${this.serverId}.json`);
  }
}

/** One index per app run; `connect` points it at the active server. */
export const fileIndex = new FileIndexService();
