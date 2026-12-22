import AdmZip from 'adm-zip';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RestoreProgress } from '../../shared/backup';
import { findExclusion, readFileArchive } from '../../electron/backup/file-archive';
import { restoreFiles } from '../../electron/backup/file-restore';
import { readScriptArchive } from '../../electron/backup/script-archive';
import { formatNpcFile, formatWeaponFile } from '../../electron/backup/script-formats';
import { restoreScripts } from '../../electron/backup/script-restore';
import { session } from '../../electron/session/state';
import { fakeFileServer, openFakeSession, temporaryFolder } from './fakes';

vi.mock('../../electron/logger', () => ({ log: vi.fn() }));

let folder: string;

beforeEach(async () => {
  folder = await temporaryFolder();
});

afterEach(async () => {
  vi.useRealTimers();
  session.current = null;
  await fs.rm(folder, { recursive: true, force: true });
});

function createArchive(files: Record<string, string>): string {
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(files)) zip.addFile(name, Buffer.from(content));
  const archivePath = path.join(folder, 'backup.zip');
  zip.writeZip(archivePath);
  return archivePath;
}

/** Run something that waits between uploads without actually waiting. */
async function withoutWaiting<T>(run: () => Promise<T>): Promise<T> {
  vi.useFakeTimers();
  const result = run();
  await vi.runAllTimersAsync();
  return result;
}

const scriptArchive = () =>
  createArchive({
    'weapons/weapon%042Example.txt': formatWeaponFile({
      name: '*Example',
      image: 'icon.png',
      script: '//weapon',
    }),
    'weapons/readme.txt': 'not a weapon',
    'scripts/player_base.txt': '//class',
    'npcs/npcShop.txt': formatNpcFile(
      { name: 'Shop', id: 1001, type: 'OBJECT', level: 'town.nw', x: '12.5', flags: {} },
      '//npc',
    ),
    'backup-manifest.json': '{}',
  });

describe('readScriptArchive', () => {
  it('sorts scripts by folder and warns about foreign files', () => {
    const archive = readScriptArchive(scriptArchive());
    expect(archive.weapons.map((weapon) => weapon.name)).toEqual(['*Example']);
    expect(archive.classes.map((script) => script.name)).toEqual(['player_base']);
    expect(archive.npcs.map((npc) => npc.name)).toEqual(['Shop']);
    expect(archive.warnings).toEqual(['readme.txt: Missing GRAWP001 header, skipping']);
  });

  it('explains why an archive is unusable', async () => {
    const missing = path.join(folder, 'missing.zip');
    expect(() => readScriptArchive(missing)).toThrow('Archive file not found');
    const broken = path.join(folder, 'broken.zip');
    await fs.writeFile(broken, 'not a zip');
    expect(() => readScriptArchive(broken)).toThrow('Failed to open archive');
    expect(() => readScriptArchive(createArchive({ 'files/a.nw': '' }))).toThrow(
      'Archive does not contain weapons/, scripts/, or npcs/ folders',
    );
  });
});

describe('restoreScripts', () => {
  const selected = { weapons: ['*Example'], classes: ['player_base'], npcs: ['Shop'] };

  function fakeNpcServer(existing: { weapons?: string[]; npcs?: string[] } = {}) {
    return {
      getWeaponList: async () => existing.weapons ?? [],
      getClassList: () => [],
      getNpcList: () => (existing.npcs ?? []).map((name) => ({ getName: () => name })),
      createWeapon: vi.fn(),
      updateClassScript: vi.fn(),
      createNpc: vi.fn(),
      updateNpcScript: vi.fn(),
    };
  }

  function restore(nc: object, overwriteExisting: boolean, signal = new AbortController().signal) {
    const progress: RestoreProgress[] = [];
    const request = { archivePath: scriptArchive(), selected, overwriteExisting };
    const results = withoutWaiting(() =>
      restoreScripts(openFakeSession({}, nc), request, {
        signal,
        onProgress: (update) => progress.push(update),
      }),
    );
    return { results, progress };
  }

  it('uploads scripts and creates missing NPCs with their id and position', async () => {
    const nc = fakeNpcServer();
    const { results, progress } = restore(nc, false);

    expect(await results).toMatchObject({
      success: { weapons: 1, classes: 1, npcs: 1 },
      errors: [],
    });
    expect(nc.createWeapon).toHaveBeenCalledWith('*Example', 'icon.png', '//weapon');
    expect(nc.updateClassScript).toHaveBeenCalledWith('player_base', '//class');
    expect(nc.createNpc).toHaveBeenCalledWith('Shop', 'town.nw', 12.5, 30, 1001, 'OBJECT', '');
    expect(nc.updateNpcScript).toHaveBeenCalledWith('Shop', '//npc');
    expect(progress).toEqual([
      { phase: 'uploading', message: 'Uploading weapon: *Example', current: 1, total: 3 },
      { phase: 'uploading', message: 'Uploading class: player_base', current: 2, total: 3 },
      { phase: 'uploading', message: 'Uploading NPC: Shop', current: 3, total: 3 },
      { phase: 'complete', message: 'Restore complete' },
    ]);
  });

  it('skips existing scripts unless told to overwrite them', async () => {
    const existing = { weapons: ['*Example'], npcs: ['Shop'] };
    const kept = fakeNpcServer(existing);
    expect(await restore(kept, false).results).toMatchObject({
      success: { weapons: 0, classes: 1, npcs: 0 },
      skipped: { weapons: 1, classes: 0, npcs: 1 },
    });
    expect(kept.createWeapon).not.toHaveBeenCalled();

    const overwritten = fakeNpcServer(existing);
    await restore(overwritten, true).results;
    expect(overwritten.createWeapon).toHaveBeenCalledOnce();
    expect(overwritten.updateNpcScript).toHaveBeenCalledOnce();
    expect(overwritten.createNpc).not.toHaveBeenCalled();
  });

  it('reports failed uploads and goes on', async () => {
    const nc = fakeNpcServer();
    nc.createWeapon.mockImplementation(() => {
      throw new Error('refused');
    });
    expect(await restore(nc, false).results).toMatchObject({
      success: { weapons: 0, classes: 1, npcs: 1 },
      failed: { weapons: 1, classes: 0, npcs: 0 },
      errors: ['weapon *Example: Error: refused'],
    });
  });

  it('stops when cancelled', async () => {
    const nc = fakeNpcServer();
    const controller = new AbortController();
    nc.createWeapon.mockImplementation(() => controller.abort());
    const { results, progress } = restore(nc, false, controller.signal);
    await results;
    expect(nc.updateClassScript).not.toHaveBeenCalled();
    expect(progress.at(-1)).toEqual({ phase: 'cancelled', message: 'Restore cancelled' });
  });
});

describe('findExclusion', () => {
  it.each([
    ['files/levels/accounts/player1.txt', 'accounts'],
    ['files/db/a.txt', 'db'],
    ['weapons/weaponExample.txt', 'weapons'],
    ['files/logRotation/a.txt', 'logRotation'],
    ['files/serverlogs/a.txt', 'serverlogs'],
  ])('protects %s', (file, excludedFolder) => {
    expect(findExclusion(file)?.folder).toBe(excludedFolder);
  });

  it('allows script and log folders deeper down', () => {
    expect(findExclusion('files/levels/scripts/a.nw')).toBeNull();
    expect(findExclusion('files/levels/logs/a.nw')).toBeNull();
  });
});

describe('restoreFiles', () => {
  const archive = () =>
    createArchive({
      'files/levels/town.nw': 'town',
      'files/levels/house.nw': 'house',
      'files/levels/big.png': 'x'.repeat(40_000),
      'files/images/tree.png': 'tree',
      'files/accounts/player1.txt': 'secret',
      'backup-manifest.json': '{}',
    });

  function restore(rc: object, request: { folders: string[]; overwriteExisting: boolean }) {
    const progress: RestoreProgress[] = [];
    const results = withoutWaiting(() =>
      restoreFiles(
        openFakeSession(rc),
        {
          archivePath: archive(),
          selectedFolders: request.folders,
          overwriteExisting: request.overwriteExisting,
        },
        { signal: new AbortController().signal, onProgress: (update) => progress.push(update) },
      ),
    );
    return { results, progress };
  }

  it('lists what an archive offers', () => {
    expect(readFileArchive(archive())).toMatchObject({
      folders: [{ path: 'files/images' }, { path: 'files/levels' }],
      excludedFolders: [{ path: 'accounts', fileCount: 1 }],
      totalFiles: 4,
      totalExcluded: 1,
      totalLargeFiles: 1,
      warnings: ['Skipping root-level file: backup-manifest.json'],
    });
  });

  it('uploads the missing files of the selected folders to their server path', async () => {
    const uploadFile = vi.fn(async () => {});
    const rc = { ...fakeFileServer({ 'levels/Town.nw': 'newer' }), uploadFile };
    const folders = ['files/levels', 'files/accounts'];
    const { results } = restore(rc, { folders, overwriteExisting: false });

    expect(await results).toEqual({ uploaded: 2, skipped: 1, failed: 0, errors: [], warnings: [] });
    expect(uploadFile.mock.calls).toEqual([
      ['levels/big.png', Buffer.from('x'.repeat(40_000))],
      ['levels/house.nw', Buffer.from('house')],
    ]);
  });

  it('uploads nothing else while a large file is uploading', async () => {
    let active = 0;
    let largestOverlap = 0;
    const uploadFile = async (_path: string, data: Buffer) => {
      active++;
      if (data.length > 32_000) largestOverlap = Math.max(largestOverlap, active);
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (data.length > 32_000) largestOverlap = Math.max(largestOverlap, active);
      active--;
    };
    const rc = { ...fakeFileServer({}), uploadFile };
    const folders = ['files/levels'];
    expect(await restore(rc, { folders, overwriteExisting: true }).results).toMatchObject({
      uploaded: 3,
    });
    expect(largestOverlap).toBe(1);
  });

  it('uploads with a warning when the folder cannot be listed', async () => {
    const rc = {
      ...fakeFileServer({}),
      listDirectory: async () => {
        throw new Error('No read rights for images/');
      },
      uploadFile: async () => {},
    };
    const folders = ['files/images'];
    expect(await restore(rc, { folders, overwriteExisting: false }).results).toMatchObject({
      uploaded: 1,
      warnings: ['No read access to images - cannot check for existing files'],
    });
  });
});
