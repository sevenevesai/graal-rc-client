import * as fs from 'node:fs';
import path from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { FileSync } from '../../electron/services/sync/file-sync';
import { enableWatching, fakeContext, temporaryWorkspace } from './fakes';

/** An RC server holding `files`, given as path to content. */
function fakeServer(files: Record<string, string>) {
  let currentDirectory = '';
  const downloads: string[] = [];
  const uploads: string[] = [];
  return {
    downloads,
    uploads,
    getCurrentDirectory: () => currentDirectory,
    listDirectory: async (folder: string) => {
      currentDirectory = `${folder}/`;
      const inside = Object.keys(files).filter((file) => file.startsWith(currentDirectory));
      const names = inside.map((file) => file.slice(currentDirectory.length));
      const folders = names.filter((name) => name.includes('/')).map((name) => name.split('/')[0]);
      return {
        entries: [
          ...[...new Set(folders)].map((name) => ({ name, isDirectory: true, size: 0 })),
          ...names
            .filter((name) => !name.includes('/'))
            .map((name) => ({
              name,
              isDirectory: false,
              size: files[currentDirectory + name].length,
            })),
        ],
      };
    },
    downloadFile: async (file: string) => {
      downloads.push(file);
      return Buffer.from(files[file]);
    },
    uploadFile: async (file: string) => {
      uploads.push(file);
    },
  };
}

function setUp(files: Record<string, string>, excludedFolders: string[] = []) {
  const workspacePath = temporaryWorkspace();
  const server = fakeServer(files);
  const { context } = fakeContext({ rc: server });
  const sync = new FileSync(context);
  onTestFinished(() => sync.dispose());
  sync.setup(workspacePath, ['levels']);
  sync.updateConfig({ excludedFolders });
  return { sync, server, file: (name: string) => path.join(workspacePath, name) };
}

it('downloads missing and resized files, but nothing from excluded folders', async () => {
  const { sync, server, file } = setUp(
    {
      'levels/missing.nw': 'abc',
      'levels/resized.nw': 'abcdef',
      'levels/same.nw': 'abc',
      'levels/inside/deep.nw': 'abc',
      'levels/old/ignored.nw': 'abc',
    },
    ['levels/old'],
  );
  fs.writeFileSync(file('levels/resized.nw'), 'abc');
  fs.writeFileSync(file('levels/same.nw'), 'xyz');

  const result = await sync.refresh();

  expect(result).toMatchObject({ success: true, downloaded: 3, skipped: 1, errors: [] });
  expect(server.downloads.sort()).toEqual([
    'levels/inside/deep.nw',
    'levels/missing.nw',
    'levels/resized.nw',
  ]);
  expect(fs.readFileSync(file('levels/resized.nw'), 'utf-8')).toBe('abcdef');
  expect(sync.getStatus().filesCount).toBe(4);
});

it('uploads edits with a server path, but not from excluded folders', async () => {
  const { sync, server, file } = setUp({}, ['levels/old']);
  fs.mkdirSync(file('levels/old'));
  fs.mkdirSync(file('levels/new'));
  sync.updateConfig({ lastSync: Date.now() });
  await enableWatching(sync);

  fs.writeFileSync(file('levels/old/a.nw'), 'x');
  fs.writeFileSync(file('levels/new/b.nw'), 'x');

  await vi.waitFor(() => expect(server.uploads).toEqual(['levels/new/b.nw']), 15_000);
});
