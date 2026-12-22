import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { treeRows, type TreeFolder } from '../../lib/folder-tree';
import type { SortOrder } from './listing';
import { localPathTail } from './paths';
import type { FileBrowserSavedState } from './saved-state';
import type { LocalEntry } from './types';
import type { FileFilter } from './use-file-filter';
import { useFolderListing, type ListingResult } from './use-folder-listing';

interface LocalBrowserOptions {
  saved: FileBrowserSavedState | undefined;
  /** Root of the tree until the user picks another. Without one it is the home folder. */
  downloadFolder: string | undefined;
  sort: SortOrder;
  filter: FileFilter;
  onError: (message: string | null) => void;
}

const NO_CHILDREN: ReadonlyMap<string, TreeFolder[]> = new Map();

async function fetchLocalListing(path: string): Promise<ListingResult<LocalEntry>> {
  const result = await invoke('local-fs-list', { path });
  if (!result.success) return result;
  return { success: true, folder: result.resolvedPath, entries: result.entries };
}

/** The local folder tree, loaded as it is expanded, and the listing of its open folder. */
export function useLocalBrowser(options: LocalBrowserOptions) {
  const { saved, downloadFolder, sort, filter, onError } = options;
  const [root, setRoot] = useState(saved?.localRootPath ?? '');
  const [children, setChildren] = useState(NO_CHILDREN);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(saved?.localExpandedFolders),
  );
  const listing = useFolderListing({
    fetchListing: fetchLocalListing,
    hideFolders: false,
    initialFolder: saved?.localCurrentPath ?? '',
    initialScrollTop: saved?.localScrollTop ?? 0,
    sort,
    filter,
    onError,
  });
  const { folder: currentFolder, entries, load, refresh, reset } = listing;

  const loadChildren = useCallback(async (folder: string) => {
    const result = await invoke('local-fs-list', { path: folder });
    if (!result.success) {
      // Not shown: the root may be a download folder that the first download will create.
      console.warn(`[FileBrowser] Could not read ${folder}: ${result.error}`);
      return;
    }
    const folders = result.entries
      .filter((entry) => entry.isDirectory && !('error' in entry))
      .map((entry) => ({ name: entry.name, path: entry.absPath }))
      .sort((a, b) => a.name.localeCompare(b.name));
    setChildren((prev) => new Map(prev).set(folder, folders));
  }, []);

  const start = useStableCallback(async () => {
    const initialRoot = root || downloadFolder || (await invoke('local-fs-get-home')).path;
    setRoot(initialRoot);
    for (const folder of new Set([initialRoot, ...expanded])) void loadChildren(folder);
    if (currentFolder) await load(currentFolder, { keepScroll: true });
  });
  useEffect(() => void start(), [start]);

  const expand = useCallback(
    (folder: string) => {
      setExpanded((prev) => new Set(prev).add(folder));
      if (!children.has(folder)) void loadChildren(folder);
    },
    [children, loadChildren],
  );

  const toggle = useCallback(
    (folder: string) => {
      if (!expanded.has(folder)) {
        expand(folder);
        return;
      }
      setExpanded((prev) => {
        const next = new Set(prev);
        next.delete(folder);
        return next;
      });
    },
    [expanded, expand],
  );

  /** Let the user pick another root. Resolves to false when they cancel. */
  const chooseRoot = useCallback(async (): Promise<boolean> => {
    const result = await invoke('select-folder');
    if (!result.success) return false;
    setRoot(result.data);
    setExpanded(new Set());
    setChildren(NO_CHILDREN);
    reset();
    void loadChildren(result.data);
    return true;
  }, [reset, loadChildren]);

  const remove = async (names: string[]) => {
    const doomed = new Set(names);
    const errors: string[] = [];
    for (const { name, absPath } of entries.filter((entry) => doomed.has(entry.name))) {
      const result = await invoke('local-fs-delete', { path: absPath });
      if (!result.success) errors.push(`${name}: ${result.error}`);
    }
    await refresh(currentFolder);
    if (errors.length > 0) onError(`Could not delete ${errors.join(', ')}`);
  };

  const rename = async (name: string, newName: string) => {
    const entry = entries.find((candidate) => candidate.name === name);
    if (!entry) return;
    const newPath = entry.absPath.slice(0, -name.length) + newName;
    const result = await invoke('local-fs-rename', { oldPath: entry.absPath, newPath });
    if (result.success) await refresh(currentFolder);
    else onError(result.error);
  };

  const tree = useMemo(
    () =>
      root
        ? treeRows(
            [{ name: localPathTail(root, 1), path: root }],
            (path) => children.get(path),
            expanded,
          )
        : [],
    [root, children, expanded],
  );

  return { root, listing, tree, expanded, expand, toggle, chooseRoot, remove, rename };
}

export type LocalBrowser = ReturnType<typeof useLocalBrowser>;
