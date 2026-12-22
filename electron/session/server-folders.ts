/** Sorted top-level folder names from a list of folder-right paths. */
export function rootFolders(rights: readonly string[]): string[] {
  const roots = rights
    .map((path) => path.split('/').find((segment) => segment !== ''))
    .filter((root): root is string => root !== undefined);
  return [...new Set(roots)].sort();
}
