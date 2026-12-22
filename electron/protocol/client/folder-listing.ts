import { PacketReader } from '../util/packet-reader';
import { splitFilePath } from './file-paths';
import { splitRightsList } from './folder-rights';

export interface FileEntry {
  name: string;
  isDirectory: boolean;
  /** Rights on this file, such as `rw`. Empty for folders. */
  permissions: string;
  size: number;
  /** Seconds since 1970. Zero for folders. */
  modTime: number;
}

export interface DirectoryListing {
  path: string;
  entries: FileEntry[];
}

/** Characters that packet 65 sends as the bytes from 0xAC on. */
const TOKENS = ',"\\/*:<>?|';
const FIRST_TOKEN = 0xac;

/**
 * Whether a name from the server is one plain path segment. Names become local paths in backups
 * and sync, where `..` or a separator would write outside the chosen folder.
 */
function isSafeName(name: string): boolean {
  return name !== '' && name !== '.' && name !== '..' && !/[/\\\0]/.test(name);
}

/** Reads the folder rights packet (65) into the distinct folders it mentions, in first-seen order. */
export function parseRightsFolders(payload: Buffer): string[] {
  const text = payload
    .toString('latin1')
    .replace(/[\xac-\xb5]/g, (byte) => TOKENS[byte.charCodeAt(0) - FIRST_TOKEN]);
  // A Set, because lists can name thousands of folders.
  const folders = new Set<string>();
  for (const rule of splitRightsList(text)) {
    const space = rule.indexOf(' ');
    const { folder } = splitFilePath(rule.slice(space + 1));
    if (space > 0 && folder.split('/').every(isSafeName)) folders.add(folder);
  }
  return [...folders];
}

/**
 * Reads a listing packet (66). It holds files only; subfolders come from `rightsFolders`, the
 * folders the account has rights to.
 */
export function parseFolderListing(
  payload: Buffer,
  rightsFolders: readonly string[],
): DirectoryListing {
  // Tolerant: a stray newline byte in the packet cuts it short, and the files before it still count.
  const reader = PacketReader.tolerant(payload);
  const path = reader.readLength8String();
  const entries = subfolders(path, rightsFolders).map(folderEntry);

  while (reader.available()) {
    reader.skip(1); // A space before every entry.
    const entry = reader.readLength8Buffer();
    if (entry.length === 0) break;
    const file = readFileEntry(entry);
    if (isSafeName(file.name)) entries.push(file);
  }
  return { path, entries };
}

function subfolders(path: string, rightsFolders: readonly string[]): string[] {
  const prefix = path === '' || path.endsWith('/') ? path : `${path}/`;
  const names = new Set<string>();
  for (const folder of rightsFolders) {
    if (!folder.startsWith(prefix)) continue;
    const below = folder.slice(prefix.length);
    const slash = below.indexOf('/');
    const name = slash > 0 ? below.slice(0, slash) : below;
    if (name) names.add(name);
  }
  return [...names];
}

function folderEntry(name: string): FileEntry {
  return { name, isDirectory: true, permissions: '', size: 0, modTime: 0 };
}

function readFileEntry(entry: Buffer): FileEntry {
  const reader = PacketReader.tolerant(entry);
  return {
    name: reader.readLength8String(),
    isDirectory: false,
    permissions: reader.readLength8String(),
    size: reader.readInt40(),
    modTime: reader.readInt40(),
  };
}
