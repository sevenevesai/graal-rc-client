import { app } from 'electron';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import type { BackupHistoryEntry } from '../../shared/backup';
import { log } from '../logger';

const MAX_ENTRIES = 50;

const historyPath = () => path.join(app.getPath('userData'), 'backup-history.json');

/** Oldest first. */
export async function loadBackupHistory(): Promise<BackupHistoryEntry[]> {
  try {
    return JSON.parse(await fs.readFile(historyPath(), 'utf-8')) as BackupHistoryEntry[];
  } catch (error) {
    const isFirstBackup = (error as NodeJS.ErrnoException).code === 'ENOENT';
    if (!isFirstBackup) log(`[Backup] Could not load history: ${error}`);
    return [];
  }
}

/** The history is a convenience, so failing to save it must not fail the backup. */
export async function addToBackupHistory(entry: BackupHistoryEntry): Promise<void> {
  const history = [...(await loadBackupHistory()), entry].slice(-MAX_ENTRIES);
  try {
    await fs.writeFile(historyPath(), JSON.stringify(history, null, 2));
  } catch (error) {
    log(`[Backup] Could not save history: ${error}`);
  }
}
