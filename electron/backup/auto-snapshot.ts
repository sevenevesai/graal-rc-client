/**
 * Keeps earlier versions of the server data that is easiest to damage: every read refreshes the
 * latest snapshot, and every save first moves that into the history. A snapshot that fails is
 * logged and nothing more, because it must never block the read or save it belongs to.
 */
import { shell } from 'electron';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import type { SnapshotArea, SnapshotFormat } from '../../shared/backup';
import { log } from '../logger';
import { LATEST_READ, snapshotFile, snapshotFolder, toPanelText } from './snapshot-files';

/**
 * Snapshots from earlier days kept per account; today's are always kept. The other areas are
 * small and few, so their history is unlimited.
 */
const MAX_OLDER_PLAYER_SNAPSHOTS = 30;

const FORMATS: readonly SnapshotFormat[] = ['json', 'bin', 'txt'];

/**
 * Record a successful read. `received` is the payload as the server sent it, or null when only
 * the parsed form is available.
 */
export async function snapshotRead(
  serverName: string,
  area: SnapshotArea,
  entity: string | undefined,
  received: string | null,
  parsed: unknown,
): Promise<void> {
  try {
    const folder = snapshotFolder(serverName, area, entity);
    const originalFolder = path.join(folder, 'original');
    await fs.mkdir(originalFolder, { recursive: true });

    const files: [SnapshotFormat, string | Buffer][] = [['json', JSON.stringify(parsed, null, 2)]];
    if (received !== null) {
      // Graal text is Latin-1, so this keeps every received byte.
      files.push(['bin', Buffer.from(received, 'latin1')]);
      const text = toPanelText(area, received);
      if (text !== null) files.push(['txt', text]);
    }

    const hasOriginal = (await snapshotNames(originalFolder)).length > 0;
    const stamp = currentStamp();
    for (const [format, content] of files) {
      if (!hasOriginal) await writeAtomically(snapshotFile(originalFolder, stamp, format), content);
      await writeAtomically(snapshotFile(folder, LATEST_READ, format), content);
    }
  } catch (error) {
    log(`[Snapshots] Could not record ${area} ${entity ?? ''}: ${error}`);
  }
}

/** Copy the latest read into the history, unless the newest history entry already equals it. */
export async function snapshotPreWrite(
  serverName: string,
  area: SnapshotArea,
  entity: string | undefined,
): Promise<void> {
  try {
    const folder = snapshotFolder(serverName, area, entity);
    const latest = await readIfExists(snapshotFile(folder, LATEST_READ, 'json'));
    if (!latest) return;

    const historyFolder = path.join(folder, 'history');
    await fs.mkdir(historyFolder, { recursive: true });
    const newest = (await snapshotNames(historyFolder)).at(-1);
    if (newest) {
      const previous = await fs.readFile(snapshotFile(historyFolder, newest, 'json'));
      if (previous.equals(latest)) return;
    }

    const stamp = currentStamp();
    for (const format of FORMATS) {
      const content = await readIfExists(snapshotFile(folder, LATEST_READ, format));
      if (content) await fs.writeFile(snapshotFile(historyFolder, stamp, format), content);
    }
    if (area === 'player-props') await prunePlayerHistory(historyFolder);
  } catch (error) {
    log(`[Snapshots] Could not add ${area} ${entity ?? ''} to the history: ${error}`);
  }
}

async function prunePlayerHistory(historyFolder: string): Promise<void> {
  const today = currentStamp().slice(0, 'yyyy-mm-dd'.length);
  const older = (await snapshotNames(historyFolder)).filter((stamp) => !stamp.startsWith(today));
  for (const stamp of older.slice(0, -MAX_OLDER_PLAYER_SNAPSHOTS)) {
    for (const format of FORMATS) {
      await fs.rm(snapshotFile(historyFolder, stamp, format), { force: true });
    }
  }
}

/** Show the snapshots of an area, or of the whole server, in the system's file manager. */
export async function openSnapshotFolder(
  serverName: string,
  area?: SnapshotArea,
  entity?: string,
): Promise<void> {
  const folder = snapshotFolder(serverName, area, entity);
  // There may be no snapshot yet, and opening a missing folder fails.
  await fs.mkdir(folder, { recursive: true });
  const problem = await shell.openPath(folder);
  if (problem) throw new Error(problem);
}

/** ISO time without the colons that Windows file names can't have, so names sort by time. */
function currentStamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

/** Base names of the snapshots in a folder, oldest first. */
async function snapshotNames(folder: string): Promise<string[]> {
  const files = await fs.readdir(folder);
  return files
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .sort();
}

/** A crash halfway through must not leave a truncated snapshot behind. */
async function writeAtomically(filePath: string, content: string | Buffer): Promise<void> {
  const temporaryPath = `${filePath}.tmp`;
  await fs.writeFile(temporaryPath, content);
  await fs.rename(temporaryPath, filePath);
}

async function readIfExists(filePath: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
