/** Form in which file paths are compared: forward slashes, none at the ends, lower case. */
export function comparablePath(path: string): string {
  return path
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

/** `folder/sub/` for any spelling of a folder, and an empty string for the root. */
export function folderPath(path: string): string {
  const folder = path.replace(/\/+/g, '/').replace(/^\//, '');
  return folder === '' || folder.endsWith('/') ? folder : `${folder}/`;
}

/** Splits `folder/file` into `folder` and `file`. */
export function splitFilePath(path: string): { folder: string; name: string } {
  const lastSlash = path.lastIndexOf('/');
  return { folder: path.slice(0, Math.max(lastSlash, 0)), name: path.slice(lastSlash + 1) };
}

/**
 * Whether a file the server sent answers a request. The server may name the file by its full
 * path, by the end of it, or by file name alone. Only whole path segments count, because
 * `gate.png` must not answer a request for `big-gate.png`.
 */
export function isRequestedFile(requestedPath: string, sentName: string): boolean {
  const requested = comparablePath(requestedPath);
  const sent = comparablePath(sentName);
  return requested === sent || requested.endsWith(`/${sent}`) || sent.endsWith(`/${requested}`);
}

/** The path in a refusal such as `No read rights for levels/a.nw`, or null for other log lines. */
export function refusedPath(message: string): string | null {
  const match = /^(?:No read rights for|File does not exist:)\s*(.+?)\s*$/.exec(message);
  return match ? match[1] : null;
}
