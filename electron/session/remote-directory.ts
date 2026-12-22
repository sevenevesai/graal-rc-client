import type { DirectoryListing, RCClient } from '../protocol/client/rc-client';

/**
 * The RC server keeps one current directory per login. Listings change it and downloads resolve
 * against it, so interleaved requests can fetch a file from the wrong folder (the server answers
 * "Server rejected file request"). Every directory change plus the request that depends on it
 * runs under this lock, and so do uploads, which go to the current directory.
 */
let tail: Promise<unknown> = Promise.resolve();

function withDirectoryLock<T>(run: () => Promise<T>): Promise<T> {
  const result = tail.then(run);
  // A failed request must not block the ones queued behind it; its caller sees the rejection.
  tail = result.catch(() => undefined);
  return result;
}

export function listRemoteDirectory(
  rc: RCClient,
  folder: string,
  timeoutMs?: number,
): Promise<DirectoryListing> {
  return withDirectoryLock(() => rc.listDirectory(folder, timeoutMs));
}

export function uploadRemoteFile(rc: RCClient, path: string, content: Buffer): Promise<void> {
  return withDirectoryLock(() => rc.uploadFile(path, content));
}

export function moveRemoteFile(rc: RCClient, oldPath: string, newPath: string): Promise<void> {
  return withDirectoryLock(() => rc.moveFile(oldPath, newPath));
}

export async function downloadRemoteFile(
  rc: RCClient,
  path: string,
  timeoutMs?: number,
): Promise<Buffer> {
  // The server handles packets in order, so only sending the request needs the lock. The
  // response is awaited outside it, which lets downloads from one folder run in parallel.
  const { response } = await withDirectoryLock(async () => {
    const lastSlash = path.lastIndexOf('/');
    const folder = lastSlash > 0 ? path.slice(0, lastSlash) : null;
    if (folder !== null && rc.getCurrentDirectory() !== `${folder}/`)
      await rc.listDirectory(folder);
    return { response: rc.downloadFile(path, timeoutMs) };
  });
  return response;
}
