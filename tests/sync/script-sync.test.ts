import * as fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ScriptSync } from '../../electron/services/sync/script-sync';
import { parseFolderRightRules } from '../../electron/protocol/client/folder-rights';
import { enableWatching, fakeContext, temporaryWorkspace } from './fakes';

/** File events come late while the machine is busy with other tests. */
const WATCH_TIMEOUT_MS = 15_000;

function setUp(weapons: Record<string, string>, overrides: { rc?: object; nc?: object } = {}) {
  const workspacePath = temporaryWorkspace();
  const requested: string[] = [];
  const uploads: Array<{ name: string; image: string; script: string }> = [];
  const { context, pulls, pushes } = fakeContext({
    rc: { getAccountFolderRightRules: async () => null, ...overrides.rc },
    nc: {
      getWeaponList: async () => Object.keys(weapons),
      getClassList: () => [],
      getNpcList: () => [],
      getWeapon: async (name: string) => {
        requested.push(name);
        return { name, image: `${name}.png`, script: weapons[name] };
      },
      createWeapon: (name: string, image: string, script: string) =>
        uploads.push({ name, image, script }),
      ...overrides.nc,
    },
  });
  const sync = new ScriptSync(context);
  onTestFinished(() => sync.dispose());
  sync.setup(workspacePath);
  const file = (relativePath: string) => path.join(workspacePath, relativePath);
  return { sync, workspacePath, file, requested, uploads, pulls, pushes };
}

/** Enable without a first download, which only happens when the last one was a while ago. */
async function startWatching(sync: ScriptSync) {
  sync.updateConfig({ lastSync: Date.now(), enablePolling: false });
  await enableWatching(sync);
}

describe('downloading scripts', () => {
  it('writes changed scripts and leaves matching ones alone', async () => {
    const { sync, file, pulls } = setUp({ 'Staff/New': 'a\u00A7b', Same: 'x\u00A7y' });
    fs.mkdirSync(file('weapons'), { recursive: true });
    fs.writeFileSync(file('weapons/Same.gs2'), 'x\r\ny');

    const result = await sync.refresh();

    expect(result).toMatchObject({ success: true, downloaded: 1, skipped: 1, errors: [] });
    expect(fs.readFileSync(file('weapons/Staff%2FNew.gs2'), 'utf-8')).toBe('a\nb');
    expect(fs.readFileSync(file('weapons/Same.gs2'), 'utf-8')).toBe('x\r\ny');
    expect(pulls).toEqual([{ type: 'scripts', downloaded: 1 }]);
  });

  it('never requests scripts outside the folder rights, unless the filter is off', async () => {
    const { sync, requested } = setUp(
      { Allowed: 'a', Secret: 'b' },
      { rc: { getAccountFolderRightRules: async () => parseFolderRightRules(['r weapons/A*']) } },
    );

    await sync.refresh();
    expect(requested).toEqual(['Allowed']);
    expect(sync.getStatus().noAccess).toEqual([
      { type: 'weapons', name: 'Secret', source: 'rights' },
    ]);

    sync.updateConfig({ respectFolderRights: false });
    await sync.refresh();
    expect(requested).toContain('Secret');
  });

  it('asks for a denied script once and remembers the answer', async () => {
    const getWeapon = vi.fn().mockRejectedValue(new Error('No read rights for WEAPONS/Secret'));
    const { sync } = setUp({ Secret: '' }, { nc: { getWeapon } });

    const first = await sync.refresh();
    const second = await sync.refresh();

    expect(getWeapon).toHaveBeenCalledTimes(1);
    expect(first.errors).toHaveLength(1);
    expect(second.errors).toHaveLength(0);
    expect(sync.getStatus().noAccess).toEqual([
      { type: 'weapons', name: 'Secret', source: 'server' },
    ]);
  });

  it('gives up when the connection closes and does not count as a sync', async () => {
    const names = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`Script${i}`, 'x']));
    const { sync } = setUp(names, {
      nc: {
        getWeapon: async () => {
          sync.dispose();
          throw new Error('not connected');
        },
      },
    });

    const result = await sync.refresh();

    expect(result.success).toBe(false);
    expect(sync.getConfig()?.lastSync).toBe(0);
  });
});

describe('uploading local edits', () => {
  it('sends an edited script with its name and image on the server', async () => {
    const { sync, file, uploads, pushes } = setUp({ 'Staff/Example': 'old' });
    await startWatching(sync);

    fs.writeFileSync(file('weapons/Staff%2FExample.gs2'), 'echo("hi");\r\n');

    await vi.waitFor(
      () =>
        expect(uploads).toEqual([
          { name: 'Staff/Example', image: 'Staff/Example.png', script: 'echo("hi");\n' },
        ]),
      WATCH_TIMEOUT_MS,
    );
    expect(pushes).toEqual([{ type: 'script', path: 'weapons/Staff/Example' }]);
    expect(sync.getStatus()).toMatchObject({ totalUploads: 1, failedUploads: [] });
  });

  it('reports a failed upload and retries when the same content is saved again', async () => {
    const createWeapon = vi.fn().mockImplementationOnce(() => {
      throw new Error('Connection lost');
    });
    const { sync, file } = setUp({}, { nc: { createWeapon } });
    await startWatching(sync);

    fs.writeFileSync(file('weapons/Example.gs2'), 'x');
    await vi.waitFor(
      () =>
        expect(sync.getStatus().failedUploads).toEqual([
          { path: 'weapons/Example', error: 'Connection lost' },
        ]),
      WATCH_TIMEOUT_MS,
    );

    fs.writeFileSync(file('weapons/Example.gs2'), 'x');
    await vi.waitFor(() => expect(sync.getStatus().failedUploads).toEqual([]), WATCH_TIMEOUT_MS);
    expect(createWeapon).toHaveBeenCalledTimes(2);
  });

  it('reports an NPC that does not exist on the server instead of dropping the edit', async () => {
    const { sync, file } = setUp({});
    await startWatching(sync);

    fs.writeFileSync(file('npcs/Nobody.gs2'), 'x');

    await vi.waitFor(
      () => expect(sync.getStatus().failedUploads[0]?.path).toBe('npcs/Nobody'),
      WATCH_TIMEOUT_MS,
    );
    expect(sync.getStatus().totalUploads).toBe(0);
  });
});
