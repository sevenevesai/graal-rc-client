/**
 * Reads the snapshots that `auto-snapshot.ts` writes. Restoring one goes through the panel's
 * normal save, so nothing here writes or deletes.
 */
import * as fs from 'node:fs/promises';
import path from 'node:path';
import type {
  SnapshotArea,
  SnapshotEntry,
  SnapshotFormat,
  SnapshotListing,
  SnapshotRequest,
} from '../../shared/backup';
import { LATEST_READ, snapshotFile, snapshotFolder, toPanelText } from './snapshot-files';

export async function listSnapshots(
  serverName: string,
  area: SnapshotArea,
  entity?: string,
): Promise<SnapshotListing> {
  const folder = snapshotFolder(serverName, area, entity);
  const originals = await listEntries(path.join(folder, 'original'));
  const latest = await listEntries(folder);
  const history = await listEntries(path.join(folder, 'history'));
  return {
    original: originals.at(-1),
    latestRead: latest.find((entry) => entry.stamp === LATEST_READ),
    history: history.reverse(),
  };
}

export async function readSnapshot(serverName: string, request: SnapshotRequest): Promise<string> {
  const { area, entity, location, stamp, format } = request;
  const folder = snapshotFolder(serverName, area, entity);
  const pathOf = (extension: SnapshotFormat) => {
    if (location === 'latest-read') return snapshotFile(folder, LATEST_READ, extension);
    if (!stamp) throw new Error(`A ${location} snapshot needs a stamp`);
    return snapshotFile(path.join(folder, location), stamp, extension);
  };

  try {
    return await fs.readFile(pathOf(format), format === 'bin' ? 'latin1' : 'utf8');
  } catch (error) {
    const isMissing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    if (!isMissing || format !== 'txt') throw error;
    // Snapshots from older versions of the app have no text file, but it can be derived.
    const text = toPanelText(area, await fs.readFile(pathOf('bin'), 'latin1'));
    if (text === null) throw error;
    return text;
  }
}

/** The snapshots in one folder, oldest first. Files that differ only in extension are one entry. */
async function listEntries(folder: string): Promise<SnapshotEntry[]> {
  const formatsByStamp = new Map<string, SnapshotFormat[]>();
  for (const file of await readFolder(folder)) {
    const { name: stamp, ext } = path.parse(file);
    const format = ext.slice(1);
    if (!isSnapshotFormat(format)) continue;
    formatsByStamp.set(stamp, [...(formatsByStamp.get(stamp) ?? []), format]);
  }

  const entries: SnapshotEntry[] = [];
  for (const [stamp, formats] of formatsByStamp) {
    const mainFormat = formats.includes('json') ? 'json' : formats[0];
    const { mtimeMs, size } = await fs.stat(snapshotFile(folder, stamp, mainFormat));
    entries.push({ stamp, mtime: mtimeMs, sizeBytes: size, formats: formats.sort() });
  }
  return entries.sort((a, b) => a.stamp.localeCompare(b.stamp));
}

async function readFolder(folder: string): Promise<string[]> {
  try {
    return await fs.readdir(folder);
  } catch (error) {
    // Nothing has been captured here yet.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

function isSnapshotFormat(extension: string): extension is SnapshotFormat {
  return extension === 'txt' || extension === 'json' || extension === 'bin';
}
