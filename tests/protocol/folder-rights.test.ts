import { describe, expect, it } from 'vitest';
import {
  canRead,
  type FolderRightRule,
  isScriptReadable,
  parseFolderRightRules,
  splitRightsList,
} from '../../electron/protocol/client/folder-rights';

const rulesFrom = (...lines: string[]) => parseFolderRightRules(lines);

describe('parseFolderRightRules', () => {
  it('reads flags and patterns from the quoted list', () => {
    const rules = parseFolderRightRules(splitRightsList('"rw levels/*.nw","-r images\\*.gif"'));
    expect(rules).toEqual([
      { pattern: 'levels/*.nw', read: true, write: true, deny: false, specificity: 10 },
      { pattern: 'images/*.gif', read: true, write: false, deny: true, specificity: 11 },
    ]);
  });

  it('ignores lines that are not rules', () => {
    expect(rulesFrom('levels/*', 'x levels/*', 'r ', '')).toEqual([]);
    expect(splitRightsList('')).toEqual([]);
  });
});

describe('canRead', () => {
  it('matches a wildcard within one path segment, ignoring case', () => {
    const rules = rulesFrom('r Levels/*');
    expect(canRead(rules, 'levels/town.nw')).toBe(true);
    expect(canRead(rules, 'levels/sub/town.nw')).toBe(false);
  });

  it('lets the most specific rule decide, and the last one among equals', () => {
    const rules = rulesFrom('r levels/*', '-r levels/secret*', 'r a/b', '-r a/b');
    expect(canRead(rules, 'levels/town.nw')).toBe(true);
    expect(canRead(rules, 'levels/secret.nw')).toBe(false);
    expect(canRead(rules, 'a/b')).toBe(false);
  });

  it('denies what no rule mentions and what is only writable', () => {
    const rules = rulesFrom('w scripts/*');
    expect(canRead(rules, 'scripts/a')).toBe(false);
    expect(canRead(rules, 'other/a')).toBe(false);
    expect(canRead([], 'other/a')).toBe(false);
  });

  it('lets a folder without a wildcard cover everything in it', () => {
    const rules = rulesFrom('r levels');
    expect(canRead(rules, 'levels/sub/town.nw')).toBe(true);
    expect(canRead(rules, 'levels2/town.nw')).toBe(false);
  });

  it('decides like a scan over every rule in list order', () => {
    const rules = rulesFrom(
      'rw levels/*.nw',
      'r levels/*/*',
      '-r levels/secret/*',
      'r Levels/Tiledefs',
      'rw npcs/*.txt',
      'r WEAPONS/*',
      'r WEAPONS/*/*',
      '-r weapons/Admin/*',
      'r *',
      'r */public/*',
      'r lev?ls/x?.png',
      'w scripts/*',
      'r \\images\\*.gif',
      'r images/',
      'r classes/*',
      '-r classes/Core',
      'r CLASSES/Core',
    );
    const paths = [
      'levels/a.nw',
      'levels/sub/b.nw',
      'levels/secret/c.nw',
      'levels/tiledefs/x.txt',
      'LEVELS/TILEDEFS',
      'npcs/a.txt',
      'npcs/a',
      'weapons/Tools/Sword',
      'WEAPONS/admin/Ban',
      'weapons/x',
      'readme',
      'docs/public/a',
      'levels/x1.png',
      'leve1s/x1.png',
      'scripts/a',
      'images/a.gif',
      'images/sub/a.gif',
      'classes/core',
      'classes/Other',
      '',
    ];
    for (const path of paths)
      expect([path, canRead(rules, path)]).toEqual([path, scan(rules, path)]);
  });
});

/** Without the index: every rule is checked by itself. */
function scan(rules: FolderRightRule[], path: string): boolean {
  let decisive: FolderRightRule | undefined;
  for (const rule of rules) {
    if (!canRead([{ ...rule, deny: false }], path)) continue;
    if (!decisive || rule.specificity >= decisive.specificity) decisive = rule;
  }
  return decisive !== undefined && !decisive.deny;
}

describe('isScriptReadable', () => {
  it('uses the grants for the virtual script folders', () => {
    const rules = rulesFrom('rw WEAPONS/*', 'rw WEAPONS/*/*', 'rw CLASSES/*', 'rw npcs/*.txt');
    expect(isScriptReadable(rules, 'weapons', 'Tools/Trade')).toBe(true);
    expect(isScriptReadable(rules, 'weapons', 'Tools/Trade/Window')).toBe(false);
    expect(isScriptReadable(rules, 'classes', 'shop')).toBe(true);
    expect(isScriptReadable(rules, 'npcs', 'Bank')).toBe(true);
  });

  it('accepts rules that start with a wildcard', () => {
    expect(isScriptReadable(rulesFrom('rw */*'), 'classes', 'shop')).toBe(true);
  });

  it('gets no answer from a list of folders on disk, which is why packet 65 is not used', () => {
    const folders = rulesFrom('rw levels/*', 'rw levels/guns/*', 'rw weapons/*', 'rw scripts/*');
    expect(isScriptReadable(folders, 'classes', 'shop')).toBe(false);
    expect(isScriptReadable(folders, 'weapons', 'Tools/Trade')).toBe(false);
  });
});
