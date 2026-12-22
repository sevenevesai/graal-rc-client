import { listRemoteDirectory, uploadRemoteFile } from '../session/remote-directory';
import type {
  FileRestoreRequest,
  FileRestoreResults,
  RestorePhase,
  RestoreProgress,
} from '../../shared/backup';
import { log } from '../logger';
import type { Connection } from '../session/state';
import { isAlive } from './connection';
import { LARGE_FILE_BYTES, selectFolders, type RestorableFolder } from './file-archive';
import { delay, waitUntil } from './timing';

interface UploadPacing {
  readonly concurrency: number;
  readonly spacingMs: number;
}
// The server answers every upload with a full listing of the folder, so uploads are paced. A
// folder that couldn't even be listed gets fewer and slower ones.
const NORMAL_PACING: UploadPacing = { concurrency: 25, spacingMs: 50 };
const CAUTIOUS_PACING: UploadPacing = { concurrency: 10, spacingMs: 100 };

const FOLDER_SPACING_MS = 100;
const REPORT_INTERVAL_FILES = 50;

// Listing time grows with the number of files.
const LISTING_TIMEOUT_MS = 5000;
const LISTING_TIMEOUT_PER_FILE_MS = 2;
const MAX_LISTING_TIMEOUT_MS = 60_000;

/** Upload the selected folders of a backup archive. Failures are counted, not thrown. */
export async function restoreFiles(
  connection: Connection,
  request: FileRestoreRequest,
  options: { signal: AbortSignal; onProgress: (progress: RestoreProgress) => void },
): Promise<FileRestoreResults> {
  const { rc } = connection;
  // The server answers folder listings only after the file browser has been opened.
  if (rc.getFolderRights().length === 0) await rc.requestFolderRights();

  const folders = selectFolders(request.archivePath, request.selectedFolders);
  log(`[RestoreFiles] Restoring ${folders.length} folders from ${request.archivePath}`);
  return new FileRestore(connection, request.overwriteExisting, options).run(folders);
}

type RestorableFile = RestorableFolder['files'][number];

class FileRestore {
  private readonly results = {
    uploaded: 0,
    skipped: 0,
    failed: 0,
    errors: [] as string[],
    warnings: [] as string[],
  };
  /** An archive can hold two folders that map to the same one on the server. */
  private readonly uploadedPaths = new Set<string>();
  private readonly signal: AbortSignal;
  private processed = 0;
  private total = 0;
  private active = 0;

  constructor(
    private readonly connection: Connection,
    private readonly overwriteExisting: boolean,
    private readonly options: {
      signal: AbortSignal;
      onProgress: (progress: RestoreProgress) => void;
    },
  ) {
    this.signal = options.signal;
  }

  async run(folders: readonly RestorableFolder[]): Promise<FileRestoreResults> {
    this.total = folders.reduce((sum, folder) => sum + folder.files.length, 0);
    this.reportCount('Starting restore...');

    // One folder at a time: the server keeps a single current directory per login.
    for (const folder of folders) {
      if (this.signal.aborted) break;
      await this.restoreFolder(folder);
    }

    if (this.signal.aborted) this.report('cancelled', 'Restore cancelled');
    else this.report('complete', 'Restore complete');
    const { uploaded, skipped, failed } = this.results;
    log(`[RestoreFiles] Finished: ${uploaded} uploaded, ${skipped} skipped, ${failed} failed`);
    return this.results;
  }

  private async restoreFolder({ serverFolder, files }: RestorableFolder): Promise<void> {
    let pacing = NORMAL_PACING;
    let missing = files;
    if (!this.overwriteExisting) {
      const existing = await this.listExistingFiles(serverFolder, files.length);
      if (!existing) pacing = CAUTIOUS_PACING;
      missing = files.filter(
        ({ serverPath, content }) =>
          !existing?.has(content.name.toLowerCase()) &&
          !this.uploadedPaths.has(serverPath.toLowerCase()),
      );
      const skipped = files.length - missing.length;
      this.results.skipped += skipped;
      this.processed += skipped;
    }

    if (missing.length === 0) {
      this.reportCount(`Skipped: ${serverFolder} (${files.length} files exist)`);
      return;
    }

    const startedAt = Date.now();
    await this.uploadFiles(serverFolder, missing, pacing);
    const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    log(`[RestoreFiles] ${serverFolder}: ${missing.length} of ${files.length} files, ${seconds}s`);
    await delay(FOLDER_SPACING_MS);
  }

  /** Lower-cased names in a server folder, or null when it can't be listed. */
  private async listExistingFiles(
    serverFolder: string,
    expectedFiles: number,
  ): Promise<Set<string> | null> {
    const timeoutMs = Math.min(
      MAX_LISTING_TIMEOUT_MS,
      LISTING_TIMEOUT_MS + expectedFiles * LISTING_TIMEOUT_PER_FILE_MS,
    );
    try {
      const { entries } = await listRemoteDirectory(
        this.connection.rc,
        `${serverFolder}/`,
        timeoutMs,
      );
      const files = entries.filter((entry) => !entry.isDirectory);
      return new Set(files.map((file) => file.name.toLowerCase()));
    } catch (error) {
      log(`[RestoreFiles] Could not list ${serverFolder}: ${error}`);
      const message = String(error);
      const isRefused = message.includes('No read rights') || message.includes('timeout');
      this.results.warnings.push(
        isRefused
          ? `No read access to ${serverFolder} - cannot check for existing files`
          : `Could not check existing files in ${serverFolder}: ${message}`,
      );
      return null;
    }
  }

  private async uploadFiles(
    serverFolder: string,
    files: readonly RestorableFile[],
    pacing: UploadPacing,
  ): Promise<void> {
    const uploads: Promise<void>[] = [];
    for (const { serverPath, content } of files) {
      if (this.signal.aborted) break;
      const data = content.read();
      // A chunked upload has no file name per chunk, so nothing else may be uploading meanwhile.
      const isLarge = data.length > LARGE_FILE_BYTES;
      await waitUntil(() => this.canStartNext(isLarge ? 1 : pacing.concurrency));
      await delay(pacing.spacingMs);
      if (this.signal.aborted) break;

      const upload = this.uploadFile(serverFolder, serverPath, data);
      uploads.push(upload);
      if (isLarge) await upload;
    }
    await Promise.all(uploads);
  }

  private canStartNext(concurrency: number): boolean {
    if (this.signal.aborted || !isAlive(this.connection)) return true;
    return this.active < concurrency && !this.connection.rc.hasLargeUploadInProgress();
  }

  private async uploadFile(serverFolder: string, serverPath: string, data: Buffer): Promise<void> {
    this.active++;
    try {
      await uploadRemoteFile(this.connection.rc, serverPath, data);
      this.results.uploaded++;
      this.uploadedPaths.add(serverPath.toLowerCase());
      this.processed++;
      if (this.processed % REPORT_INTERVAL_FILES === 0 || this.processed === this.total) {
        this.reportCount(`Uploading: ${serverFolder} (${this.processed}/${this.total})`);
      }
    } catch (error) {
      this.processed++;
      this.results.failed++;
      this.results.errors.push(`${serverPath}: ${error}`);
      log(`[RestoreFiles] Failed to upload ${serverPath}: ${error}`);
    } finally {
      this.active--;
    }
  }

  private reportCount(message: string): void {
    this.options.onProgress({
      phase: 'uploading',
      message,
      current: this.processed,
      total: this.total,
    });
  }

  private report(phase: RestorePhase, message: string): void {
    this.options.onProgress({ phase, message });
  }
}
