import { type Archiver, ZipArchive } from 'archiver';
import * as fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { log } from '../logger';

const ZIP_TIMEOUT_MS = 300_000;
const REPORT_INTERVAL_FILES = 10;
const REPORT_INTERVAL_MS = 500;

/**
 * Pack a folder into a ZIP. Rejects when it takes too long or `signal` aborts, leaving no partial
 * archive behind.
 */
export async function zipDirectory(
  sourceDir: string,
  zipPath: string,
  options: { signal: AbortSignal; onProgress: (addedFiles: number, totalFiles: number) => void },
): Promise<void> {
  const totalFiles = await countFiles(sourceDir);
  // Level 1 is the fastest, which matters more than size for a large backup.
  const archive = new ZipArchive({ zlib: { level: 1 } });
  reportProgress(archive, totalFiles, options.onProgress);
  archive.on('warning', (error) => log(`[Backup] ZIP warning: ${error}`));

  const stop = new AbortController();
  const cancel = () => stop.abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    stop.abort();
  }, ZIP_TIMEOUT_MS);
  options.signal.addEventListener('abort', cancel);

  try {
    options.signal.throwIfAborted();
    archive.directory(sourceDir, false);
    const written = pipeline(archive, fs.createWriteStream(zipPath), { signal: stop.signal });
    await Promise.all([archive.finalize(), written]);
    log(`[Backup] Created ${zipPath} (${archive.pointer()} bytes)`);
  } catch (error) {
    archive.abort();
    await fs.promises.rm(zipPath, { force: true });
    throw timedOut ? new Error('ZIP creation timed out') : error;
  } finally {
    clearTimeout(timer);
    options.signal.removeEventListener('abort', cancel);
  }
}

function reportProgress(
  archive: Archiver,
  totalFiles: number,
  onProgress: (addedFiles: number, totalFiles: number) => void,
): void {
  let addedFiles = 0;
  let lastReport = 0;
  archive.on('entry', (entry) => {
    // Folders get entries of their own, which `totalFiles` leaves out.
    if (entry.name.endsWith('/')) return;
    addedFiles++;
    const isDue =
      addedFiles % REPORT_INTERVAL_FILES === 0 || Date.now() - lastReport > REPORT_INTERVAL_MS;
    if (!isDue && addedFiles !== totalFiles) return;
    lastReport = Date.now();
    onProgress(addedFiles, totalFiles);
  });
}

async function countFiles(dir: string): Promise<number> {
  let count = 0;
  for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
    count += entry.isDirectory() ? await countFiles(path.join(dir, entry.name)) : 1;
  }
  return count;
}
