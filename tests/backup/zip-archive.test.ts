import AdmZip from 'adm-zip';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { zipDirectory } from '../../electron/backup/zip-archive';
import { temporaryFolder } from './fakes';

vi.mock('../../electron/logger', () => ({ log: vi.fn() }));

let folder: string;
let source: string;
let zipPath: string;

beforeEach(async () => {
  folder = await temporaryFolder();
  source = path.join(folder, 'source');
  zipPath = path.join(folder, 'backup.zip');
  await fs.mkdir(path.join(source, 'levels/images'), { recursive: true });
  for (let index = 0; index < 12; index++) {
    await fs.writeFile(path.join(source, 'levels/images', `${index}.png`), 'image'.repeat(1000));
  }
  await fs.writeFile(path.join(source, 'manifest.json'), '{}');
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

describe('zipDirectory', () => {
  it('packs the folder and counts files but not folders', async () => {
    const onProgress = vi.fn();
    await zipDirectory(source, zipPath, { signal: new AbortController().signal, onProgress });

    const zip = new AdmZip(zipPath);
    expect(zip.readAsText('levels/images/3.png')).toBe('image'.repeat(1000));
    expect(onProgress).toHaveBeenLastCalledWith(13, 13);
  });

  it('leaves no archive behind when cancelled', async () => {
    const controller = new AbortController();
    const zipping = zipDirectory(source, zipPath, {
      signal: controller.signal,
      onProgress: () => controller.abort(),
    });
    await expect(zipping).rejects.toThrow();
    expect(await fs.readdir(folder)).toEqual(['source']);
  });
});
