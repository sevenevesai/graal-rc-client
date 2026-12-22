import * as fs from 'node:fs';
import path from 'node:path';
import * as localImageCache from '../services/local-image-cache';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

export const localImageHandlers = defineHandlers({
  /** Resolved from the local cache only; there is no server-side image lookup. */
  'find-and-download-image': ({ imageName }: { imageName: string }) =>
    attempt(async () => {
      const localPath = localImageCache.lookup(imageName);
      if (!localPath) throw new Error('Image not found in local cache');
      const buf = await fs.promises.readFile(localPath);
      return { data: buf.toString('base64'), path: localPath, source: 'local' as const };
    }),

  'local-image-cache-init': ({ extraFolder }: { extraFolder?: string }) =>
    attempt(() => localImageCache.rebuildIndex(extraFolder || undefined)),

  'local-image-cache-stats': () => ({ success: true as const, ...localImageCache.getStats() }),

  /** Worlds server folders, plus the tiles of the one matching `serverName`. */
  'worlds-tiles-list': ({ serverName }: { serverName?: string }) =>
    attempt(() => localImageCache.listWorldsTiles(serverName)),

  'worlds-tiles-list-server': ({ serverFolder }: { serverFolder: string }) =>
    attempt(() => ({ tiles: localImageCache.listWorldsServerTiles(serverFolder) })),

  /** Used to import a tile picked from the Worlds list. */
  'read-file-base64': ({ fullPath }: { fullPath: string }) =>
    attempt(async () => {
      const buf = await fs.promises.readFile(fullPath);
      return { data: buf.toString('base64'), name: path.basename(fullPath) };
    }),
});
