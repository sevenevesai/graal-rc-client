import { describe, expect, it } from 'vitest';
import {
  appendRules,
  buildFolderTree,
  insertRules,
  parseRule,
  parseRules,
  removeRules,
  ROOT_FOLDER,
  searchFolders,
  visibleFolders,
  withFileType,
} from '../../src/features/server-config/folder-config';

const treeOf = (text: string) => buildFolderTree(parseRules(text));
const pathsOf = (nodes: { path: string }[]) => nodes.map((node) => node.path);

describe('parseRule', () => {
  it('reads the type in any case and keeps spaces in the pattern', () => {
    expect(parseRule('  LEVEL \t maps/my town*.nw ')).toEqual({
      type: 'level',
      pattern: 'maps/my town*.nw',
    });
  });

  it.each(['', '# file *.png', 'files *.png', 'file'])('ignores %j', (line) => {
    expect(parseRule(line)).toBeNull();
  });
});

describe('buildFolderTree', () => {
  it('always contains the root', () => {
    const { nodes } = treeOf('');
    expect(nodes).toEqual([
      { name: 'levels/', path: ROOT_FOLDER, depth: 0, hasChildren: false, types: new Set() },
    ]);
  });

  it('creates the parents of a folder and marks them as such', () => {
    const { nodes } = treeOf('file   images/hats/*.png');
    expect(
      nodes.map(({ path, name, depth, hasChildren }) => [path, name, depth, hasChildren]),
    ).toEqual([
      [ROOT_FOLDER, 'levels/', 0, true],
      ['images', 'images', 1, true],
      ['images/hats', 'hats', 2, false],
    ]);
  });

  it('merges the types of one pattern', () => {
    const { patternsByFolder } = treeOf('level   maps/*.nw\nfile   maps/*.nw\nfile   maps/*.png');
    expect(patternsByFolder.get('maps')).toEqual([
      { pattern: 'maps/*.nw', filename: '*.nw', types: new Set(['level', 'file']) },
      { pattern: 'maps/*.png', filename: '*.png', types: new Set(['file']) },
    ]);
  });

  it('lists a folder before its siblings whose names extend it', () => {
    const { nodes } = treeOf('file   a-b/*.png\nfile   a/c/*.png');
    expect(pathsOf(nodes)).toEqual([ROOT_FOLDER, 'a', 'a/c', 'a-b']);
  });

  it('keeps a folder called levels apart from the root', () => {
    const { patternsByFolder } = treeOf('file   *.txt\nfile   levels/*.nw');
    expect(patternsByFolder.get(ROOT_FOLDER)?.map((entry) => entry.pattern)).toEqual(['*.txt']);
    expect(patternsByFolder.get('levels')?.map((entry) => entry.pattern)).toEqual(['levels/*.nw']);
  });
});

describe('folder visibility', () => {
  const { nodes } = treeOf('file   a/b/c/*.png\nfile   d/*.png');

  it('hides folders below a collapsed one', () => {
    expect(pathsOf(visibleFolders(nodes, (path) => path === 'a'))).toEqual([
      ROOT_FOLDER,
      'a',
      'a/b',
      'd',
    ]);
  });

  it('finds folders by any part of their path', () => {
    expect(pathsOf(searchFolders(nodes, 'A/B'))).toEqual(['a/b', 'a/b/c']);
  });
});

describe('withFileType', () => {
  it.each(['maps/*.nw', 'world.gmap', 'maps/*.nw*'])('adds file for %s', (pattern) => {
    expect(withFileType(['level'], pattern)).toEqual(['level', 'file']);
  });

  it('leaves other patterns, other types and existing file rules alone', () => {
    expect(withFileType(['level'], 'maps/*.png')).toEqual(['level']);
    expect(withFileType(['body'], 'maps/*.nw')).toEqual(['body']);
    expect(withFileType(['file', 'level'], 'maps/*.nw')).toEqual(['file', 'level']);
  });
});

describe('editing rules', () => {
  const text = '# images\nfile   images/*.png\n\n# maps\nlevel   maps/*.nw';

  it('inserts after the last rule of the same folder', () => {
    expect(insertRules(text, ['file', 'body'], 'images/*.gif')).toBe(
      '# images\nfile   images/*.png\nfile   images/*.gif\nbody   images/*.gif\n\n# maps\nlevel   maps/*.nw',
    );
  });

  it('inserts after the rules of a parent folder', () => {
    expect(insertRules(text, ['file'], 'images/hats/*.png').split('\n')[2]).toBe(
      'file   images/hats/*.png',
    );
  });

  it('inserts at the end when no rule is related', () => {
    expect(insertRules(text, ['file'], 'sounds/*.wav')).toBe(`${text}\nfile   sounds/*.wav`);
  });

  it('appends', () => {
    expect(appendRules(text, ['head'], '*.png')).toBe(`${text}\nhead   *.png`);
  });

  it('removes one type or the whole pattern and keeps everything else', () => {
    const rules = '# note\nfile   *.png\nbody\t*.png\nfile   *.gif';
    expect(removeRules(rules, '*.png', 'body')).toBe('# note\nfile   *.png\nfile   *.gif');
    expect(removeRules(rules, '*.png')).toBe('# note\nfile   *.gif');
  });
});
