import * as fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { snapshotPreWrite, snapshotRead } from '../../electron/backup/auto-snapshot';
import { listSnapshots, readSnapshot } from '../../electron/backup/snapshot-restore';
import { temporaryFolder } from './fakes';

let folder: string;
vi.mock('electron', () => ({ app: { getPath: () => folder }, shell: {} }));
vi.mock('../../electron/logger', () => ({ log: vi.fn() }));

const SERVER = 'My Server';
const readOptions = (text: string) => snapshotRead(SERVER, 'server-options', undefined, text, text);
const history = async () => (await listSnapshots(SERVER, 'server-options')).history;

beforeEach(async () => {
  folder = await temporaryFolder();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2025-01-31T18:00:00Z') });
});

afterEach(async () => {
  vi.useRealTimers();
  await fs.rm(folder, { recursive: true, force: true });
});

/** Snapshots are named by time, so tests move the clock between them. */
const waitASecond = () => vi.setSystemTime(Date.now() + 1000);

describe('snapshots', () => {
  it('keeps the first read as the original and refreshes the latest', async () => {
    await readOptions('"a=1","b=2"');
    waitASecond();
    await readOptions('"a=2"');

    const { original, latestRead } = await listSnapshots(SERVER, 'server-options');
    expect(original).toMatchObject({
      stamp: '2025-01-31T18-00-00-000Z',
      formats: ['bin', 'json', 'txt'],
    });
    expect(latestRead?.stamp).toBe('latest-read');
    const read = (location: 'original' | 'latest-read') =>
      readSnapshot(SERVER, {
        area: 'server-options',
        location,
        stamp: original?.stamp,
        format: 'txt',
      });
    expect(await read('original')).toBe('a=1\nb=2');
    expect(await read('latest-read')).toBe('a=2');
  });

  it('adds what a save replaces to the history, once, newest first', async () => {
    await readOptions('"a=1"');
    await snapshotPreWrite(SERVER, 'server-options', undefined);
    waitASecond();
    await snapshotPreWrite(SERVER, 'server-options', undefined);
    expect(await history()).toHaveLength(1);

    await readOptions('"a=2"');
    await snapshotPreWrite(SERVER, 'server-options', undefined);
    expect((await history()).map((entry) => entry.stamp)).toEqual([
      '2025-01-31T18-00-01-000Z',
      '2025-01-31T18-00-00-000Z',
    ]);
  });

  it('records nothing before the first read', async () => {
    await snapshotPreWrite(SERVER, 'server-options', undefined);
    expect(await listSnapshots(SERVER, 'server-options')).toEqual({ history: [] });
  });

  it('derives the text of snapshots that were saved without it', async () => {
    await readOptions('"caf\u00e9","b"');
    const root = path.join(folder, 'backups', SERVER, 'server-options');
    await fs.rm(path.join(root, 'latest-read.txt'));
    const text = readSnapshot(SERVER, {
      area: 'server-options',
      location: 'latest-read',
      format: 'txt',
    });
    expect(await text).toBe('caf\u00e9\nb');
  });

  it("limits a player's history to today and 30 older snapshots", async () => {
    const historyFolder = path.join(folder, 'backups', SERVER, 'player-props/player1/history');
    await fs.mkdir(historyFolder, { recursive: true });
    const stamps = Array.from({ length: 35 }, (_, index) => `2025-01-31T18-00-${10 + index}-000Z`);
    await Promise.all(
      stamps.map((stamp) => fs.writeFile(path.join(historyFolder, `${stamp}.json`), '{}')),
    );

    vi.setSystemTime(new Date('2025-02-01T12:00:00Z'));
    await snapshotRead(SERVER, 'player-props', 'player1', null, { gralats: 5 });
    await snapshotPreWrite(SERVER, 'player-props', 'player1');

    const { history } = await listSnapshots(SERVER, 'player-props', 'player1');
    expect(history).toHaveLength(31);
    expect(history[0].stamp).toMatch(/^2025-02-01/);
    expect(history.at(-1)?.stamp).toBe(stamps[5]);
  });
});
