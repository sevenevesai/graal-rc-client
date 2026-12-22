import { describe, expect, it } from 'vitest';
import {
  folderAccessToText,
  hasRight,
  textToFolderAccess,
  toggleRight,
} from '../../src/features/players/player-rights';

describe('rights bitmask', () => {
  it('toggles one bit and leaves the others', () => {
    const rights = toggleRight(0b101, 4);
    expect(rights).toBe(0b10101);
    expect(hasRight(rights, 4)).toBe(true);
    expect(toggleRight(rights, 4)).toBe(0b101);
  });

  it('keeps bits above 32', () => {
    const high = 2 ** 34;
    expect(toggleRight(high, 0)).toBe(high + 1);
    expect(toggleRight(high + 1, 0)).toBe(high);
  });
});

describe('folder access', () => {
  it('converts between the quoted list and one rule per line', () => {
    const list = '"rw levels/*","-r images/*.gif"';
    expect(folderAccessToText(list)).toBe('rw levels/*\n-r images/*.gif');
    expect(textToFolderAccess(folderAccessToText(list))).toBe(list);
  });

  it('skips blank lines and is empty for no rules', () => {
    expect(textToFolderAccess(' r docs/* \r\n\n')).toBe('"r docs/*"');
    expect(folderAccessToText('')).toBe('');
    expect(textToFolderAccess('')).toBe('');
  });
});
