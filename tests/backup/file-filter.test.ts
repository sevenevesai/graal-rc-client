import { describe, expect, it } from 'vitest';
import { createFileFilter, isOfferedForBackup } from '../../electron/backup/file-filter';

describe('createFileFilter', () => {
  it('accepts everything without patterns', () => {
    expect(createFileFilter('', '')('levels/town.nw')).toBe(true);
  });

  it('matches file types at the end of the path, ignoring case', () => {
    const accepts = createFileFilter('*.nw, *.png', '');
    expect(accepts('levels/town.NW')).toBe(true);
    expect(accepts('levels/images/tree.png')).toBe(true);
    expect(accepts('levels/town.nw.bak')).toBe(false);
  });

  it('excludes paths that contain a pattern', () => {
    const accepts = createFileFilter('', '*.bak, temp/*, draft');
    expect(accepts('levels/town.bak')).toBe(false);
    expect(accepts('levels/temp/a.nw')).toBe(false);
    expect(accepts('levels/town_Draft.nw')).toBe(false);
    expect(accepts('levels/town.nw')).toBe(true);
  });

  it('ignores the empty pattern a trailing comma leaves', () => {
    expect(createFileFilter('*.nw,', '')('a.png')).toBe(false);
    expect(createFileFilter('', '*.bak,')('a.png')).toBe(true);
  });

  it('treats regular expression characters literally', () => {
    const accepts = createFileFilter('', 'old (1)/*, [x*');
    expect(accepts('old (1)/a.nw')).toBe(false);
    expect(accepts('old 1/a.nw')).toBe(true);
    expect(createFileFilter('', '*.bak')('levels/xbak.nw')).toBe(true);
  });
});

describe('isOfferedForBackup', () => {
  it.each([
    'weapons',
    'NPCs/a',
    'accounts',
    'logs',
    'logs_old/a',
    'server-logs',
    'logRotation/old',
  ])('hides %s', (folder) => {
    expect(isOfferedForBackup(folder)).toBe(false);
  });

  it.each(['logos', 'dialogs', 'login'])(
    'offers %s, which only looks like a log folder',
    (folder) => {
      expect(isOfferedForBackup(folder)).toBe(true);
    },
  );

  it('looks at the top level only', () => {
    expect(isOfferedForBackup('levels/logs')).toBe(true);
  });
});
