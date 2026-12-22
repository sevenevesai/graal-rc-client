import * as fs from 'node:fs/promises';
import path from 'node:path';
import { log } from '../logger';
import { downloadRemoteFile, listRemoteDirectory } from '../session/remote-directory';
import type { BackupRun } from './backup-run';
import type { FilesByFolder } from './folder-scan';
import { delay, waitUntil, withTimeout } from './timing';

// Servers drop clients that ask for too much too fast, so these limits work as a set.
const FILE_CONCURRENCY = 50;
const RETRY_CONCURRENCY = 25;
const REQUEST_SPACING_MS = 5;
const FILE_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

const WRITE_TIMEOUT_MS = 30_000;
const STALL_WARNING_MS = 60_000;
const FOLDER_TIMEOUT_MS = 300_000;
const STATUS_INTERVAL_MS = 5000;

type DownloadRequest = (file: string) => Promise<Buffer>;

/**
 * Download the scanned files into `targetDir`. Folders are processed one after another because
 * the server resolves download requests against its current directory.
 */
export async function downloadFiles(
  run: BackupRun,
  filesByFolder: FilesByFolder,
  targetDir: string,
): Promise<void> {
  let folderNumber = 0;
  let failedFiles = 0;

  for (const [folder, files] of filesByFolder) {
    if (run.isStopped()) break;
    folderNumber++;
    run.report('downloading', `Folder ${folderNumber}/${filesByFolder.size}: ${folder}`);

    const { rc } = run.connection;
    // Goes back to the folder when browsing files meanwhile has changed the current directory.
    let request: DownloadRequest = (file) => downloadRemoteFile(rc, file, FILE_TIMEOUT_MS);
    try {
      await listRemoteDirectory(rc, folder);
    } catch (error) {
      log(`[Backup] Could not navigate to ${folder}: ${error}`);
      // A listing that timed out may have changed directory anyway. Trying to list the folder
      // again for each of its files would take that timeout every time.
      request = (file) => rc.downloadFile(file, FILE_TIMEOUT_MS);
    }

    const failed = await downloadFolder(run, files, targetDir, request);
    failedFiles += failed;
    log(`[Backup] ${folder}: ${files.length} files, ${failed} failed`);
  }

  if (filesByFolder.size > 0) log(`[Backup] Files done, ${failedFiles} failed`);
}

/** Resolves to the number of files that still failed after the last retry. */
async function downloadFolder(
  run: BackupRun,
  files: readonly string[],
  targetDir: string,
  request: DownloadRequest,
): Promise<number> {
  let remaining = files;
  for (let attempt = 0; attempt <= MAX_RETRIES && remaining.length > 0; attempt++) {
    if (run.isStopped()) break;
    if (attempt > 0) {
      log(`[Backup] Retry ${attempt} for ${remaining.length} files`);
      await delay(RETRY_DELAY_MS);
    }
    const concurrency = attempt === 0 ? FILE_CONCURRENCY : RETRY_CONCURRENCY;
    remaining = await new DownloadBatch(run, targetDir, concurrency, request).download(remaining);
  }
  return remaining.length;
}

/** One pass over a folder's files, with a limited number of downloads in flight. */
class DownloadBatch {
  private readonly active = new Set<string>();
  private readonly failed: string[] = [];
  /** Lower-cased paths, to notice names that Windows treats as the same file. */
  private readonly written = new Set<string>();
  private lastCompletion = Date.now();

  constructor(
    private readonly run: BackupRun,
    private readonly targetDir: string,
    private readonly concurrency: number,
    private readonly request: DownloadRequest,
  ) {}

  /** Resolves to the files worth retrying. */
  async download(files: readonly string[]): Promise<string[]> {
    const downloads: Promise<void>[] = [];
    for (const file of files) {
      if (this.hasStalled()) break;
      await waitUntil(() => this.canStartNext());
      await delay(REQUEST_SPACING_MS);
      if (this.run.isStopped()) break;
      downloads.push(this.downloadFile(file));
    }
    await this.finish(downloads);
    return this.failed;
  }

  /** A large file takes the whole connection, so requests sent meanwhile would time out. */
  private canStartNext(): boolean {
    if (this.run.isStopped()) return true;
    return this.active.size < this.concurrency && !this.run.connection.rc.hasLargeFileInProgress();
  }

  private hasStalled(): boolean {
    const idleMs = Date.now() - this.lastCompletion;
    if (idleMs > STALL_WARNING_MS) {
      log(`[Backup] No download finished for ${Math.round(idleMs / 1000)}s`);
    }
    return idleMs > FOLDER_TIMEOUT_MS;
  }

  private async downloadFile(file: string): Promise<void> {
    this.active.add(file);
    try {
      const data = await this.request(file);
      await this.save(file, data);
      this.run.completedFiles++;
    } catch (error) {
      log(`[Backup] Failed to back up ${file}: ${error}`);
      this.failed.push(file);
    } finally {
      this.active.delete(file);
      this.lastCompletion = Date.now();
      this.run.reportDownload(`${this.run.completedFiles}/${this.run.totalFiles} files`);
    }
  }

  private async save(file: string, data: Buffer): Promise<void> {
    const key = file.toLowerCase();
    if (this.written.has(key)) {
      log(`[Backup] Skipping ${file}: another file has the same name in different case`);
      return;
    }
    // Claimed before writing, so the two can't write to one file at the same time.
    this.written.add(key);

    const target = path.join(this.targetDir, file);
    const write = async () => {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, data);
    };
    await withTimeout(write(), WRITE_TIMEOUT_MS, 'File write timeout');
    this.run.totalBytes += data.length;
  }

  private async finish(downloads: Promise<void>[]): Promise<void> {
    const { rc } = this.run.connection;
    const status = setInterval(() => {
      const waiting = rc.getPendingDownloadPaths().join(', ');
      log(`[Backup] Waiting for ${rc.getPendingDownloadCount()} downloads: ${waiting}`);
    }, STATUS_INTERVAL_MS);
    try {
      await withTimeout(Promise.all(downloads), FOLDER_TIMEOUT_MS, 'Download batch timeout');
    } catch (error) {
      log(`[Backup] ${error}, continuing with the completed files`);
    } finally {
      clearInterval(status);
    }
  }
}
