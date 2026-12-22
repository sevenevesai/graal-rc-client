import AdmZip from 'adm-zip';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupProgress, BackupRequest } from '../../shared/backup';
import { readScriptArchive } from '../../electron/backup/script-archive';
import { backupName, runBackup } from '../../electron/backup/server-backup';
import { parseFolderRightRules } from '../../electron/protocol/client/folder-rights';
import { session } from '../../electron/session/state';
import { fakeFileServer, openFakeSession, temporaryFolder } from './fakes';

let folder: string;
vi.mock('electron', () => ({ app: { getPath: (name: string) => path.join(folder, name) } }));
vi.mock('../../electron/session/workspace', () => ({ fireHook: vi.fn() }));
vi.mock('../../electron/logger', () => ({ log: vi.fn() }));

const FILES = {
  'levels/town.nw': 'town',
  'levels/images/tree.png': 'tree',
  'levels/images/old/tree.png': 'old tree',
};

const npcServer = {
  getWeapon: async (name: string) => ({ name, image: 'icon.png', script: `//weapon ${name}` }),
  getClass: async (name: string) => ({ name, script: `//class ${name}` }),
  getNpcScript: async (name: string) => ({ name, script: `//npc ${name}` }),
  getFullNpcData: async (name: string) => ({
    name,
    id: 1001,
    type: 'OBJECT',
    level: 'town.nw',
    flags: { open: true },
  }),
  getNpcList: () => [],
};

function request(changes: Partial<BackupRequest> = {}): BackupRequest {
  return {
    scripts: { weapons: [], classes: [], npcs: [] },
    scriptExportFormat: 'graal',
    folders: [],
    includeSubfolders: true,
    fileTypeFilter: '',
    excludePatterns: '',
    outputPath: path.join(folder, 'output'),
    createZip: false,
    ...changes,
  };
}

function options(controller = new AbortController()) {
  const progress: BackupProgress[] = [];
  return {
    progress,
    signal: controller.signal,
    onProgress: (p: BackupProgress) => progress.push(p),
  };
}

beforeEach(async () => {
  folder = await temporaryFolder();
  await fs.mkdir(path.join(folder, 'userData'));
});

afterEach(async () => {
  session.current = null;
  await fs.rm(folder, { recursive: true, force: true });
});

describe('backupName', () => {
  it('uses local time and only characters that file names allow', () => {
    const startedAt = new Date(2025, 0, 31, 0, 5, 9);
    expect(backupName('My Server!', startedAt)).toBe('My_Server_-backup-2025-01-31-00-05-09');
  });
});

describe('runBackup', () => {
  it('downloads folders recursively, listing each once although all are selected', async () => {
    const rc = fakeFileServer(FILES);
    const connection = openFakeSession(rc);
    const { progress, ...run } = options();

    const { outputPath } = await runBackup(
      connection,
      request({ folders: ['levels', 'levels/images', 'levels/images/old'] }),
      run,
    );

    // Once for the scan and once to navigate before downloading.
    expect(rc.listed.sort()).toEqual(
      ['levels', 'levels/images', 'levels/images/old'].flatMap((name) => [name, name]),
    );
    for (const [file, content] of Object.entries(FILES)) {
      expect(await fs.readFile(path.join(outputPath, 'files', file), 'utf8')).toBe(content);
    }
    expect(progress.at(-1)).toMatchObject({ phase: 'complete', filesCompleted: 3, filesTotal: 3 });
  });

  it('stays in the selected folders and applies the filters', async () => {
    const rc = fakeFileServer({ ...FILES, 'levels/town.bak': '' });
    await runBackup(
      openFakeSession(rc),
      request({ folders: ['levels'], includeSubfolders: false, excludePatterns: '*.bak' }),
      options(),
    );
    expect(rc.downloaded).toEqual(['levels/town.nw']);
  });

  it('retries failed downloads', async () => {
    const rc = fakeFileServer(FILES);
    const download = vi
      .fn(rc.downloadFile)
      .mockRejectedValueOnce(new Error('Download timeout: levels/town.nw'));
    const connection = openFakeSession({ ...rc, downloadFile: download });

    const { outputPath } = await runBackup(connection, request({ folders: ['levels'] }), options());

    expect(await fs.readFile(path.join(outputPath, 'files/levels/town.nw'), 'utf8')).toBe('town');
    expect(download).toHaveBeenCalledTimes(4);
  });

  it('produces a ZIP whose scripts can be read back', async () => {
    const connection = openFakeSession(fakeFileServer(FILES), npcServer);
    const scripts = { weapons: ['*Example'], classes: ['player_base'], npcs: ['Shop'] };

    const { outputPath } = await runBackup(
      connection,
      request({ scripts, createZip: true }),
      options(),
    );

    const archive = readScriptArchive(outputPath);
    expect(archive.warnings).toEqual([]);
    expect(archive.weapons).toMatchObject([
      { name: '*Example', image: 'icon.png', script: '//weapon *Example' },
    ]);
    expect(archive.classes).toMatchObject([{ name: 'player_base', script: '//class player_base' }]);
    expect(archive.npcs).toMatchObject([{ name: 'Shop', id: 1001, flags: { open: 'true' } }]);
    const manifest = new AdmZip(outputPath).readAsText('backup-manifest.json');
    expect(JSON.parse(manifest)).toMatchObject({
      server: 'My Server',
      scripts: { weapons: 1, classes: 1, npcs: 1, skippedNoAccess: 0 },
      totalFiles: 3,
    });
    expect(await fs.readdir(path.join(folder, 'temp'))).toEqual([]);
  });

  it('never requests scripts outside the folder rights', async () => {
    const getWeapon = vi.fn(npcServer.getWeapon);
    const rules = parseFolderRightRules(['r weapons/Open*']);
    const rc = { ...fakeFileServer({}), getAccountFolderRightRules: async () => rules };
    const connection = openFakeSession(rc, { ...npcServer, getWeapon });
    const scripts = { weapons: ['OpenDoor', 'Secret'], classes: [], npcs: [] };

    await runBackup(connection, request({ scripts }), options());

    expect(getWeapon.mock.calls).toEqual([['OpenDoor']]);
  });

  it('removes everything when cancelled', async () => {
    const controller = new AbortController();
    const rc = fakeFileServer(FILES);
    const connection = openFakeSession({
      ...rc,
      downloadFile: async (file: string) => {
        controller.abort();
        return rc.downloadFile(file);
      },
    });

    const backup = runBackup(connection, request({ folders: ['levels'] }), options(controller));

    await expect(backup).rejects.toThrow('Backup cancelled');
    expect(await fs.readdir(path.join(folder, 'output'))).toEqual([]);
  });

  it('keeps the partial backup when the connection drops', async () => {
    const rc = fakeFileServer(FILES);
    const connection = openFakeSession({
      ...rc,
      downloadFile: async (file: string) => {
        session.current = null;
        return rc.downloadFile(file);
      },
    });

    const backup = runBackup(connection, request({ folders: ['levels'] }), options());

    await expect(backup).rejects.toThrow('Connection lost during backup');
    const [partial] = await fs.readdir(path.join(folder, 'output'));
    expect(await fs.readdir(path.join(folder, 'output', partial, 'files/levels'))).toEqual([
      'town.nw',
    ]);
  });
});
