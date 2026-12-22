/** Top-level folders that file sync leaves alone: scripts sync separately, the rest is server data. */
const EXCLUDED_FOLDERS = new Set([
  'weapons',
  'classes',
  'npcs',
  'weapon',
  'class',
  'npc',
  'scripts',
  'scriptfiles',
  'mainfiles',
  'logs',
  'db',
  'database',
  'databases',
  'accounts',
]);

/** Covers folders such as `logRotation` and `logFiles`. */
const EXCLUDED_PREFIX = 'log';

export function isSyncExcludedFolder(folderName: string): boolean {
  const name = folderName.toLowerCase();
  return EXCLUDED_FOLDERS.has(name) || name.startsWith(EXCLUDED_PREFIX);
}

/**
 * Whether a path is one of the user's excluded folders or inside one. `relativePath` may use the
 * local separator; exclusions are server paths and always use `/`.
 */
export function isInExcludedFolder(relativePath: string, excluded: readonly string[]): boolean {
  const serverPath = relativePath.replace(/\\/g, '/');
  return excluded.some((folder) => serverPath === folder || serverPath.startsWith(`${folder}/`));
}
