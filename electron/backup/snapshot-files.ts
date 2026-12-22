/**
 * Where automatic snapshots live, under `<userData>/backups/<server>/<area>/[<entity>/]`:
 *
 *   original/<stamp>.*   the first read ever made
 *   latest-read.*        the most recent read
 *   history/<stamp>.*    what each save replaced
 *
 * Each snapshot is up to three files that differ in extension (see `SnapshotFormat`).
 */
import { app } from 'electron';
import path from 'node:path';
import type { SnapshotArea, SnapshotFormat } from '../../shared/backup';
import { CommaTextConverter } from '../protocol/util/comma-text';

export const LATEST_READ = 'latest-read';

const commaText = new CommaTextConverter();

export function snapshotFolder(serverName: string, area?: SnapshotArea, entity?: string): string {
  const root = path.join(app.getPath('userData'), 'backups', toFolderName(serverName));
  if (!area) return root;
  return entity ? path.join(root, area, toFolderName(entity)) : path.join(root, area);
}

export function snapshotFile(folder: string, stamp: string, format: SnapshotFormat): string {
  return path.join(folder, `${stamp}.${format}`);
}

function toFolderName(name: string): string {
  // eslint-disable-next-line no-control-regex -- Windows rejects control characters in names.
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim() || 'unknown';
}

/**
 * The text a panel shows for a received payload, so a snapshot can be compared with it and pasted
 * back. Null for player props, whose JSON is already readable.
 */
export function toPanelText(area: SnapshotArea, received: string): string | null {
  switch (area) {
    case 'server-options':
    case 'folder-config':
      return commaText.convertToString(received).replace(/\r\n/g, '\n');
    case 'server-flags':
      return received;
    case 'player-props':
      return null;
  }
}
