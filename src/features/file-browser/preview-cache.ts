import { invoke } from '../../lib/ipc';

const MAX_CACHED_PREVIEWS = 50;

/** Base64 file contents by server path, oldest first. */
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

/**
 * Forget every preview. Must run on disconnect: the same path on another server is a different
 * file.
 */
export function resetPreviewCache(): void {
  cache.clear();
  pending.clear();
}

/** Contents of a server file for a hover preview, or null when it cannot be read. */
export function loadPreview(path: string): Promise<string | null> {
  const cached = cache.get(path);
  if (cached !== undefined) return Promise.resolve(cached);

  const running = pending.get(path);
  if (running) return running;

  const download = invoke('file-browser-download', { path, silent: true }).then((result) => {
    // After a reset this download belongs to the previous server, so it must not be cached.
    if (pending.get(path) === download) {
      pending.delete(path);
      if (result.success) store(path, result.data);
    }
    return result.success ? result.data : null;
  });
  pending.set(path, download);
  return download;
}

function store(path: string, data: string): void {
  if (cache.size >= MAX_CACHED_PREVIEWS) {
    for (const oldest of cache.keys()) {
      cache.delete(oldest);
      break;
    }
  }
  cache.set(path, data);
}
