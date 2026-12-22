import { app, shell } from 'electron';
import * as fs from 'node:fs';
import path from 'node:path';
import { defineHandlers } from './define-handlers';
import { attempt } from './results';

/** Entries the app cannot stat (permissions, races) are still listed, flagged with `error`. */
async function describeEntry(dir: string, dirent: fs.Dirent) {
  const absPath = path.join(dir, dirent.name);
  const base = { name: dirent.name, isDirectory: dirent.isDirectory(), absPath };
  try {
    const stat = await fs.promises.stat(absPath);
    return { ...base, size: stat.size, modTime: Math.floor(stat.mtimeMs / 1000) };
  } catch {
    return { ...base, size: 0, modTime: 0, error: 'permission denied' };
  }
}

export const localFsHandlers = defineHandlers({
  'local-fs-list': ({ path: dirPath }: { path: string }) =>
    attempt(async () => {
      const resolvedPath = path.resolve(dirPath);
      const dirents = await fs.promises.readdir(resolvedPath, { withFileTypes: true });
      const entries = await Promise.all(
        dirents.map((dirent) => describeEntry(resolvedPath, dirent)),
      );
      return { entries, resolvedPath };
    }),

  'local-fs-read-file': ({ path: filePath }: { path: string }) =>
    attempt(async () => {
      const buf = await fs.promises.readFile(path.resolve(filePath));
      return { data: buf.toString('base64') };
    }),

  'local-fs-write-file': ({ path: filePath, data }: { path: string; data: string }) =>
    attempt(async () => {
      const resolved = path.resolve(filePath);
      await fs.promises.mkdir(path.dirname(resolved), { recursive: true });
      await fs.promises.writeFile(resolved, Buffer.from(data, 'base64'));
    }),

  'local-fs-delete': ({ path: targetPath }: { path: string }) =>
    attempt(() => fs.promises.rm(path.resolve(targetPath), { recursive: true })),

  'local-fs-rename': ({ oldPath, newPath }: { oldPath: string; newPath: string }) =>
    attempt(() => fs.promises.rename(path.resolve(oldPath), path.resolve(newPath))),

  'local-fs-get-home': () => ({ success: true as const, path: app.getPath('home') }),

  'local-fs-open-in-explorer': ({ path: targetPath }: { path: string }) =>
    attempt(() => shell.showItemInFolder(path.resolve(targetPath))),
});
