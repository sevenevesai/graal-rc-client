export type FileFilter = (path: string) => boolean;

/**
 * Build a filter from the user's comma-separated patterns. File types match the end of a path,
 * exclusions anywhere in it; both ignore case.
 */
export function createFileFilter(fileTypes: string, exclusions: string): FileFilter {
  const suffixes = splitPatterns(fileTypes).map((type) => type.replace('*', '').toLowerCase());
  const excluded = splitPatterns(exclusions).map(toMatcher);

  return (path) => {
    const lowerPath = path.toLowerCase();
    if (suffixes.length > 0 && !suffixes.some((suffix) => lowerPath.endsWith(suffix))) return false;
    return !excluded.some((pattern) => pattern.test(path));
  };
}

function splitPatterns(patterns: string): string[] {
  return patterns
    .split(',')
    .map((pattern) => pattern.trim())
    .filter(Boolean);
}

function toMatcher(pattern: string): RegExp {
  const literals = pattern.split('*').map((text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(literals.join('.*'), 'i');
}

/** Matches `logs`, `logs_old`, `logRotation` or `serverlogs`, but not `logos` or `dialogs`. */
export const isLogFolder = (folder: string) =>
  /^logs?$/i.test(folder) || /^[Ll]ogs?(?![a-z])|(?<!dia|cata|b)logs$|[-_]log$/.test(folder);

const HIDDEN_ROOT_FOLDERS = new Set([
  'scripts',
  'scriptfiles',
  'weapons',
  'npcs',
  'db',
  'database',
  'accounts',
]);

/** Scripts are backed up through the NPC-Server; databases, accounts and logs are not offered. */
export function isOfferedForBackup(folder: string): boolean {
  const root = folder.split('/')[0];
  return !HIDDEN_ROOT_FOLDERS.has(root.toLowerCase()) && !isLogFolder(root);
}
