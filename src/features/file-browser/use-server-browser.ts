import { useCallback, useMemo, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { indexFolders, treeRows } from '../../lib/folder-tree';
import { countLabel } from '../../lib/format';
import type { SortOrder } from './listing';
import { joinServerPath, normalizeFolder, withAncestors } from './paths';
import type { FileBrowserSavedState } from './saved-state';
import type { FileEntry } from './types';
import type { FileFilter } from './use-file-filter';
import { useFolderListing, type ListingResult } from './use-folder-listing';

interface ServerBrowserOptions {
  saved: FileBrowserSavedState | undefined;
  sort: SortOrder;
  filter: FileFilter;
  onError: (message: string | null) => void;
}

async function fetchServerListing(path: string): Promise<ListingResult<FileEntry>> {
  const result = await invoke('file-browser-list', { path });
  if (!result.success) return result;
  return { success: true, folder: normalizeFolder(result.path || path), entries: result.entries };
}

/** The server's folder tree and the listing of its open folder. */
export function useServerBrowser({ saved, sort, filter, onError }: ServerBrowserOptions) {
  const [accessibleFolders, setAccessibleFolders] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(saved?.expandedFolders),
  );
  const listing = useFolderListing({
    fetchListing: fetchServerListing,
    hideFolders: true,
    initialFolder: saved?.currentPath ?? '',
    initialScrollTop: saved?.scrollTop ?? 0,
    sort,
    filter,
    onError,
  });
  const { folder: currentFolder, entries, load, refresh } = listing;

  /** Fetch the folders the account may browse. Must succeed before a folder can be opened. */
  const connect = useCallback(async (): Promise<boolean> => {
    const result = await invoke('file-browser-init');
    if (result.success) setAccessibleFolders(result.folders);
    else onError(result.error);
    return result.success;
  }, [onError]);

  const open = useCallback(
    async (folder: string, options?: { keepScroll?: boolean }): Promise<boolean> => {
      const loaded = await load(folder, options);
      if (loaded) setExpanded((prev) => new Set([...prev, ...withAncestors(folder)]));
      return loaded;
    },
    [load],
  );

  const expand = useCallback(
    (folder: string) => setExpanded((prev) => new Set(prev).add(folder)),
    [],
  );

  const toggle = useCallback((folder: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(folder)) next.add(folder);
      return next;
    });
  }, []);

  /** Run `action` on each file, then reload `folder` and report what failed. */
  const changeFiles = async (
    folder: string,
    names: string[],
    verb: string,
    action: (path: string, name: string) => Promise<{ success: boolean; error?: string }>,
    options?: { keepScroll?: boolean },
  ) => {
    const errors: string[] = [];
    for (const name of names) {
      const result = await action(joinServerPath(folder, name), name);
      if (!result.success) errors.push(`${name}: ${result.error}`);
    }
    await refresh(folder, options);
    if (errors.length > 0) {
      onError(`Could not ${verb} ${countLabel(errors.length, 'file')}. ${errors[0]}`);
    }
  };

  const remove = (names: string[]) =>
    changeFiles(currentFolder, names, 'delete', (path) => invoke('file-browser-delete', { path }));

  const rename = (name: string, newName: string) =>
    changeFiles(currentFolder, [name], 'rename', (oldPath) =>
      invoke('file-browser-rename', { oldPath, newPath: joinServerPath(currentFolder, newName) }),
    );

  const move = (names: string[], source: string, destination: string) =>
    changeFiles(
      source,
      names,
      'move',
      (oldPath, name) =>
        invoke('file-browser-move', { oldPath, newPath: joinServerPath(destination, name) }),
      { keepScroll: true },
    );

  // A listing can name subfolders that the access list leaves out.
  const folders = useMemo(() => {
    const listed = entries.filter((e) => e.isDirectory);
    return indexFolders([
      ...accessibleFolders,
      ...listed.map((e) => joinServerPath(currentFolder, e.name)),
    ]);
  }, [accessibleFolders, entries, currentFolder]);
  const tree = useMemo(
    () => treeRows(folders.get('') ?? [], (path) => folders.get(path) ?? [], expanded),
    [folders, expanded],
  );

  return { listing, tree, expanded, connect, open, expand, toggle, remove, rename, move };
}

export type ServerBrowser = ReturnType<typeof useServerBrowser>;
