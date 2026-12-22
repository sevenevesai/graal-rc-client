import { serverFileName, withAncestors } from '../features/file-browser/paths';

export interface TreeFolder {
  readonly name: string;
  readonly path: string;
}

export interface TreeRow extends TreeFolder {
  /** Indentation level, 0 for a root. */
  readonly depth: number;
  readonly hasChildren: boolean;
}

/** Subfolders by parent path; '' holds the top level. */
export type FolderIndex = ReadonlyMap<string, readonly TreeFolder[]>;

const byName = (a: TreeFolder, b: TreeFolder) => a.name.localeCompare(b.name);

/** Index a flat list of server folder paths, adding the parents the list leaves out. */
export function indexFolders(paths: Iterable<string>): FolderIndex {
  const index = new Map<string, TreeFolder[]>();
  const seen = new Set<string>();
  for (const path of paths) {
    let parent = '';
    for (const folder of withAncestors(path)) {
      if (!seen.has(folder)) {
        seen.add(folder);
        const siblings = index.get(parent) ?? [];
        siblings.push({ name: serverFileName(folder), path: folder });
        index.set(parent, siblings);
      }
      parent = folder;
    }
  }
  for (const siblings of index.values()) siblings.sort(byName);
  return index;
}

/**
 * The rows a tree shows, in display order. `childrenOf` returns undefined for a folder whose
 * contents are not known yet; it is shown as expandable, so that opening it can load them.
 */
export function treeRows(
  roots: readonly TreeFolder[],
  childrenOf: (path: string) => readonly TreeFolder[] | undefined,
  expanded: ReadonlySet<string>,
): TreeRow[] {
  const rows: TreeRow[] = [];
  const visit = (folders: readonly TreeFolder[], depth: number) => {
    for (const { name, path } of folders) {
      const children = childrenOf(path);
      rows.push({ name, path, depth, hasChildren: children === undefined || children.length > 0 });
      if (children && expanded.has(path)) visit(children, depth + 1);
    }
  };
  visit(roots, 0);
  return rows;
}
