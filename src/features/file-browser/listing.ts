import type { FileEntry } from './types';

export type SortColumn = 'name' | 'permissions' | 'size' | 'modTime';

export interface SortOrder {
  readonly column: SortColumn;
  readonly direction: 'asc' | 'desc';
}

const byName = (a: FileEntry, b: FileEntry) => a.name.localeCompare(b.name);

const COMPARE: Record<SortColumn, (a: FileEntry, b: FileEntry) => number> = {
  name: byName,
  permissions: (a, b) =>
    a.permissions === undefined || b.permissions === undefined
      ? byName(a, b)
      : a.permissions.localeCompare(b.permissions),
  size: (a, b) => a.size - b.size,
  modTime: (a, b) => a.modTime - b.modTime,
};

/** Sort order after a click on a column header: flip the active column, or start a new one. */
export function nextSortOrder(current: SortOrder, column: SortColumn): SortOrder {
  const flip = current.column === column && current.direction === 'asc';
  return { column, direction: flip ? 'desc' : 'asc' };
}

/** Folders come first in either direction. */
export function sortEntries<T extends FileEntry>(entries: readonly T[], order: SortOrder): T[] {
  const sign = order.direction === 'asc' ? 1 : -1;
  return [...entries].sort((a, b) =>
    a.isDirectory === b.isDirectory ? sign * COMPARE[order.column](a, b) : a.isDirectory ? -1 : 1,
  );
}

export function filterEntries<T extends FileEntry>(entries: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return entries;
  return entries.filter((entry) => entry.name.toLowerCase().includes(needle));
}

export type Selection = ReadonlySet<string>;

/**
 * Selection after a click, following the usual desktop rules. `names` is the list as shown, so a
 * shift-click range never picks up entries that a filter hides.
 */
export function selectionAfterClick(
  selection: Selection,
  names: readonly string[],
  clicked: string,
  modifiers: { toggle: boolean; range: boolean },
): Selection {
  if (modifiers.toggle) {
    const next = new Set(selection);
    if (!next.delete(clicked)) next.add(clicked);
    return next;
  }
  if (modifiers.range && selection.size > 0) {
    const [anchor] = selection;
    const from = names.indexOf(anchor);
    const to = names.indexOf(clicked);
    if (from !== -1 && to !== -1) {
      return new Set(names.slice(Math.min(from, to), Math.max(from, to) + 1));
    }
  }
  return new Set([clicked]);
}

/** Drop names that are not in `names`. Returns the same set when nothing was dropped. */
export function keepListed(selection: Selection, names: readonly string[]): Selection {
  if (selection.size === 0) return selection;
  const listed = new Set(names);
  const kept = [...selection].filter((name) => listed.has(name));
  return kept.length === selection.size ? selection : new Set(kept);
}
