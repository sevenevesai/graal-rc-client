import { app } from 'electron';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import type { BackupProgress, BackupRequest } from '../../shared/backup';
import { log } from '../logger';
import type { Connection } from '../session/state';
import { fireHook } from '../session/workspace';
import { addToBackupHistory } from './backup-history';
import { BackupRun, BackupStopped } from './backup-run';
import { ARCHIVE_FILES_FOLDER } from './file-archive';
import { downloadFiles } from './file-download';
import { scanFolders } from './folder-scan';
import { exportScripts, keepReadableScripts, listScripts } from './script-export';
import { zipDirectory } from './zip-archive';

/**
 * Download the requested scripts and files into a folder or ZIP and record it in the history.
 * Cancelling removes what was downloaded; losing the connection keeps it, since a partial backup
 * is better than none.
 */
export async function runBackup(
  connection: Connection,
  request: BackupRequest,
  options: { signal: AbortSignal; onProgress: (progress: BackupProgress) => void },
): Promise<{ outputPath: string }> {
  const startedAt = new Date();
  const run = new BackupRun(connection, options.signal, options.onProgress);
  const name = backupName(connection.server.name, startedAt);
  // A ZIP is packed from a temporary folder, a plain backup is written in place.
  const workDir = request.createZip
    ? path.join(app.getPath('temp'), `graal-backup-${startedAt.getTime()}`)
    : path.join(request.outputPath, name);

  try {
    await fs.mkdir(request.outputPath, { recursive: true });
    await fs.mkdir(workDir, { recursive: true });
    const skippedScripts = await download(run, request, workDir);
    await writeManifest(run, request, { workDir, startedAt, skippedScripts });
    const outputPath = request.createZip
      ? await packAndRemove(run, workDir, path.join(request.outputPath, `${name}.zip`))
      : workDir;

    run.report('complete', 'Backup complete!');
    await recordBackup(run, outputPath, startedAt);
    return { outputPath };
  } catch (error) {
    if (run.signal.aborted) {
      await removeFolder(workDir);
      throw new BackupStopped('Backup cancelled');
    }
    log(`[Backup] Failed: ${error}`);
    throw error;
  }
}

/** File and folder name of a backup, such as `My_Server-backup-2025-01-31-18-05-59`. */
export function backupName(serverName: string, startedAt: Date): string {
  const server = serverName.replace(/[^a-zA-Z0-9]/g, '_');
  // Swedish is the locale whose dates look like ISO ones, but in local time.
  const localTime = startedAt.toLocaleString('sv-SE').replace(/[ :]/g, '-');
  return `${server}-backup-${localTime}`;
}

/** Resolves to the number of scripts left out because the account may not read them. */
async function download(run: BackupRun, request: BackupRequest, workDir: string): Promise<number> {
  run.report('scanning', 'Counting files...');
  const requested = listScripts(request.scripts);
  const scripts = await keepReadableScripts(run.connection, requested);
  const skippedScripts = requested.length - scripts.length;
  if (skippedScripts > 0) {
    log(`[Backup] Skipping ${skippedScripts} scripts outside folder rights`);
    run.report('scanning', `Skipping ${skippedScripts} scripts without read rights...`);
  }

  run.report('scanning', 'Scanning folders...');
  run.totalFiles = scripts.length;
  const filesByFolder = await scanFolders(run, request);
  run.signal.throwIfAborted();

  // Scripts come from the NPC-Server and files from the RC server, so they don't slow each other.
  await Promise.all([
    exportScripts(run, scripts, request.scriptExportFormat, workDir),
    downloadFiles(run, filesByFolder, path.join(workDir, ARCHIVE_FILES_FOLDER)),
  ]);
  run.signal.throwIfAborted();
  if (run.isStopped()) {
    throw new BackupStopped(`Connection lost during backup. Partial backup saved to: ${workDir}`);
  }
  return skippedScripts;
}

async function writeManifest(
  run: BackupRun,
  { scripts, folders }: BackupRequest,
  details: { workDir: string; startedAt: Date; skippedScripts: number },
): Promise<void> {
  const manifest = {
    version: 1,
    timestamp: details.startedAt.toISOString(),
    server: run.connection.server.name,
    scripts: {
      weapons: scripts.weapons.length,
      classes: scripts.classes.length,
      npcs: scripts.npcs.length,
      skippedNoAccess: details.skippedScripts,
    },
    folders,
    totalFiles: run.totalFiles,
    totalBytes: run.totalBytes,
  };
  const manifestPath = path.join(details.workDir, 'backup-manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
}

async function packAndRemove(run: BackupRun, workDir: string, zipPath: string): Promise<string> {
  run.report('archiving', 'Creating ZIP archive (0%)...');
  try {
    await zipDirectory(workDir, zipPath, {
      signal: run.signal,
      onProgress: (added, total) => {
        const percent = Math.round((added / total) * 100);
        run.report(
          'archiving',
          added === total ? 'Finalizing ZIP archive...' : `Creating ZIP archive (${percent}%)...`,
        );
      },
    });
  } finally {
    await removeFolder(workDir);
  }
  return zipPath;
}

async function recordBackup(run: BackupRun, outputPath: string, startedAt: Date): Promise<void> {
  const { totalFiles, totalBytes } = run;
  const finishedAt = Date.now();
  const duration = finishedAt - startedAt.getTime();
  await addToBackupHistory({
    id: `backup-${finishedAt}`,
    timestamp: finishedAt,
    serverName: run.connection.server.name,
    itemCount: totalFiles,
    size: totalBytes,
    path: outputPath,
    duration,
  });
  log(`[Backup] Complete: ${totalFiles} files, ${totalBytes} bytes, ${duration}ms`);
  fireHook('onBackupComplete', {
    GRAAL_BACKUP_PATH: outputPath,
    GRAAL_BACKUP_FILES: String(totalFiles),
    GRAAL_BACKUP_SIZE: String(totalBytes),
  });
}

async function removeFolder(folder: string): Promise<void> {
  try {
    await fs.rm(folder, { recursive: true, force: true });
  } catch (error) {
    log(`[Backup] Could not remove ${folder}: ${error}`);
  }
}
