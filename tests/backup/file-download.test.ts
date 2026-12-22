import * as fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupProgress } from '../../shared/backup';
import { BackupRun } from '../../electron/backup/backup-run';
import { downloadFiles } from '../../electron/backup/file-download';
import { session } from '../../electron/session/state';
import { fakeFileServer, openFakeSession } from './fakes';

vi.mock('node:fs/promises');
vi.mock('../../electron/logger', () => ({ log: vi.fn() }));

const DOWNLOAD_MS = 2000;
const files = Array.from({ length: 120 }, (_, index) => `levels/${index}.nw`);

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(fs.writeFile).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  session.current = null;
});

/** Download `files` from a server where each takes a while, and watch how many overlap. */
async function download(options: { rc?: object; fails?: (file: string) => boolean } = {}) {
  const overlaps: number[] = [];
  let active = 0;
  const rc = {
    ...fakeFileServer({}),
    downloadFile: async (file: string) => {
      overlaps.push(++active);
      await new Promise((resolve) => setTimeout(resolve, DOWNLOAD_MS));
      active--;
      if (options.fails?.(file)) throw new Error(`Download timeout: ${file}`);
      return Buffer.from('content');
    },
    ...options.rc,
  };
  const progress: BackupProgress[] = [];
  const run = new BackupRun(openFakeSession(rc), new AbortController().signal, (update) =>
    progress.push(update),
  );
  run.totalFiles = files.length;

  const finished = downloadFiles(run, new Map([['levels', files]]), 'target');
  await vi.runAllTimersAsync();
  await finished;
  return { run, overlaps, progress };
}

describe('downloadFiles', () => {
  it('keeps at most 50 downloads in flight and reports every tenth file', async () => {
    const { run, overlaps, progress } = await download();
    expect(Math.max(...overlaps)).toBe(50);
    expect(run.completedFiles).toBe(120);
    expect(fs.writeFile).toHaveBeenCalledTimes(120);
    expect(progress.map((update) => update.currentFile)).toEqual([
      'Folder 1/1: levels',
      ...Array.from({ length: 12 }, (_, index) => `${(index + 1) * 10}/120 files`),
    ]);
  });

  it('gives up after three retries, each with half the downloads in flight', async () => {
    const { run, overlaps } = await download({ fails: () => true });
    expect(run.completedFiles).toBe(0);
    expect(overlaps).toHaveLength(120 * 4);
    expect(Math.max(...overlaps.slice(120))).toBe(25);
  });

  it('starts nothing while a large file is arriving', async () => {
    const start = Date.now();
    let firstRequest = 0;
    await download({
      rc: {
        hasLargeFileInProgress: () => Date.now() - start < 5000,
        downloadFile: async () => {
          firstRequest ||= Date.now() - start;
          return Buffer.from('');
        },
      },
    });
    expect(firstRequest).toBeGreaterThanOrEqual(5000);
  });
});
