import { describe, expect, it } from 'vitest';
import {
  isInExcludedFolder,
  isSyncExcludedFolder,
} from '../../electron/services/sync/folder-exclusions';

describe('isSyncExcludedFolder', () => {
  it.each(['weapons', 'NPCs', 'accounts', 'logs', 'logRotation'])('excludes %s', (folder) => {
    expect(isSyncExcludedFolder(folder)).toBe(true);
  });

  it.each(['levels', 'images', 'weapons_old', 'catalog'])('keeps %s', (folder) => {
    expect(isSyncExcludedFolder(folder)).toBe(false);
  });
});

describe('isInExcludedFolder', () => {
  const excluded = ['levels/old'];

  it('covers the folder and everything below it', () => {
    expect(isInExcludedFolder('levels/old', excluded)).toBe(true);
    expect(isInExcludedFolder('levels/old/deep/a.nw', excluded)).toBe(true);
  });

  it('matches Windows paths', () => {
    expect(isInExcludedFolder('levels\\old\\a.nw', excluded)).toBe(true);
  });

  it('does not cover siblings that share a prefix', () => {
    expect(isInExcludedFolder('levels/older/a.nw', excluded)).toBe(false);
    expect(isInExcludedFolder('levels/a.nw', excluded)).toBe(false);
  });
});
