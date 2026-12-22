import { describe, expect, it } from 'vitest';
import {
  filterEntries,
  keepListed,
  nextSortOrder,
  selectionAfterClick,
  sortEntries,
} from '../../src/features/file-browser/listing';
import type { FileEntry } from '../../src/features/file-browser/types';

const file = (name: string, values: Partial<FileEntry> = {}): FileEntry => ({
  name,
  isDirectory: false,
  size: 0,
  modTime: 0,
  ...values,
});
const names = (entries: FileEntry[]) => entries.map((entry) => entry.name);

describe('sortEntries', () => {
  const entries = [
    file('b.txt', { size: 1, permissions: 'rw' }),
    file('folder', { isDirectory: true }),
    file('A.txt', { size: 3, permissions: 'r' }),
    file('c.txt', { size: 2, permissions: 'r' }),
  ];

  it('ignores case and keeps folders first in both directions', () => {
    expect(names(sortEntries(entries, { column: 'name', direction: 'asc' }))).toEqual([
      'folder',
      'A.txt',
      'b.txt',
      'c.txt',
    ]);
    expect(names(sortEntries(entries, { column: 'size', direction: 'desc' }))).toEqual([
      'folder',
      'A.txt',
      'c.txt',
      'b.txt',
    ]);
  });

  it('falls back to the name for local files, which have no rights', () => {
    const local = [file('b'), file('a')];
    expect(names(sortEntries(local, { column: 'permissions', direction: 'asc' }))).toEqual([
      'a',
      'b',
    ]);
  });

  it('leaves its input alone', () => {
    const before = names(entries);
    sortEntries(entries, { column: 'name', direction: 'asc' });
    expect(names(entries)).toEqual(before);
  });
});

describe('nextSortOrder', () => {
  it('flips the active column and starts others ascending', () => {
    const byName = { column: 'name', direction: 'asc' } as const;
    const byNameDesc = { column: 'name', direction: 'desc' } as const;
    expect(nextSortOrder(byName, 'name')).toEqual(byNameDesc);
    expect(nextSortOrder(byNameDesc, 'name')).toEqual(byName);
    expect(nextSortOrder(byNameDesc, 'size')).toEqual({ column: 'size', direction: 'asc' });
  });
});

describe('filterEntries', () => {
  it('matches any part of the name, ignoring case and surrounding spaces', () => {
    const entries = [file('Sword.png'), file('shield.png')];
    expect(names(filterEntries(entries, ' SWO '))).toEqual(['Sword.png']);
    expect(filterEntries(entries, '  ')).toBe(entries);
  });
});

describe('selectionAfterClick', () => {
  const shown = ['a', 'b', 'c', 'd'];
  const click = (selected: string[], clicked: string, modifiers: 'toggle' | 'range' | 'none') => [
    ...selectionAfterClick(new Set(selected), shown, clicked, {
      toggle: modifiers === 'toggle',
      range: modifiers === 'range',
    }),
  ];

  it('replaces the selection on a plain click', () => {
    expect(click(['a', 'b'], 'c', 'none')).toEqual(['c']);
  });

  it('adds and removes with toggle', () => {
    expect(click(['a'], 'c', 'toggle')).toEqual(['a', 'c']);
    expect(click(['a', 'c'], 'c', 'toggle')).toEqual(['a']);
  });

  it('selects the range from the first selected entry in either direction', () => {
    expect(click(['b'], 'd', 'range')).toEqual(['b', 'c', 'd']);
    expect(click(['c'], 'a', 'range')).toEqual(['a', 'b', 'c']);
  });

  it('selects just the clicked entry when there is no range to extend', () => {
    expect(click([], 'b', 'range')).toEqual(['b']);
    expect(click(['hidden'], 'b', 'range')).toEqual(['b']);
  });
});

describe('keepListed', () => {
  it('drops entries that are no longer shown', () => {
    expect([...keepListed(new Set(['a', 'b']), ['b', 'c'])]).toEqual(['b']);
  });

  it('returns the same set when nothing changes, so state updates are skipped', () => {
    const selection = new Set(['a']);
    expect(keepListed(selection, ['a', 'b'])).toBe(selection);
  });
});
