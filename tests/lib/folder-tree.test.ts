import { describe, expect, it } from 'vitest';
import { indexFolders, treeRows } from '../../src/lib/folder-tree';

describe('server folder tree', () => {
  const rows = (paths: string[], expanded: string[]) => {
    const index = indexFolders(paths);
    return treeRows(index.get('') ?? [], (path) => index.get(path) ?? [], new Set(expanded)).map(
      (row) => `${'  '.repeat(row.depth)}${row.name}${row.hasChildren ? '/' : ''}`,
    );
  };

  it('adds missing parents and ignores duplicates', () => {
    expect(rows(['levels/ganis/old', 'levels/ganis', 'logs', 'logs'], [])).toEqual([
      'levels/',
      'logs',
    ]);
  });

  it('shows the contents of expanded folders under their parent', () => {
    const paths = ['levels/ganis', 'levels_old', 'levels/art'];
    expect(rows(paths, ['levels'])).toEqual(['levels/', '  art', '  ganis', 'levels_old']);
  });

  it('hides an expanded folder while its parent is collapsed', () => {
    expect(rows(['a/b/c'], ['a/b'])).toEqual(['a/']);
    expect(rows(['a/b/c'], ['a', 'a/b'])).toEqual(['a/', '  b/', '    c']);
  });
});

describe('treeRows', () => {
  const root = { name: 'home', path: '/home' };

  it('offers to expand a folder whose contents are unknown', () => {
    const [row] = treeRows([root], () => undefined, new Set(['/home']));
    expect(row).toMatchObject({ name: 'home', depth: 0, hasChildren: true });
  });

  it('does not offer to expand a folder known to be empty', () => {
    expect(treeRows([root], () => [], new Set())[0].hasChildren).toBe(false);
  });
});
