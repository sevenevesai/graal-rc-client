/*
 * Server paths are '/'-separated and relative to the server root, which is ''. The server and
 * chat links may add leading or trailing slashes, so folder paths go through `normalizeFolder`
 * before they are stored or compared.
 */

export function normalizeFolder(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

export function joinServerPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name;
}

export function parentFolder(folder: string): string {
  return folder.slice(0, Math.max(0, folder.lastIndexOf('/')));
}

export function serverFileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** The folder and every folder above it, outermost first: 'a/b' gives ['a', 'a/b']. */
export function withAncestors(folder: string): string[] {
  const ancestors: string[] = [];
  for (const segment of folder.split('/').filter(Boolean)) {
    ancestors.push(joinServerPath(ancestors[ancestors.length - 1] ?? '', segment));
  }
  return ancestors;
}

/** Local paths may mix separators: the main process resolves them. */
export function joinLocalPath(folder: string, name: string): string {
  return /[\\/]$/.test(folder) ? folder + name : `${folder}/${name}`;
}

/** The last `count` segments of a local path, for display. */
export function localPathTail(path: string, count: number): string {
  return path.split(/[\\/]/).filter(Boolean).slice(-count).join('/') || path;
}
