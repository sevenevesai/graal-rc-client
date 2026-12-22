import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  filterEntries,
  keepListed,
  selectionAfterClick,
  sortEntries,
  type Selection,
  type SortOrder,
} from './listing';
import type { FileEntry } from './types';
import type { FileFilter } from './use-file-filter';
import { useScrollWindow } from './use-scroll-window';

export type ListingResult<T> =
  { success: true; folder: string; entries: T[] } | { success: false; error: string };

interface FolderListingOptions<T> {
  /** Must keep its identity between renders. */
  fetchListing: (folder: string) => Promise<ListingResult<T>>;
  /** Leave folders out of the list, for a file system whose tree already shows them. */
  hideFolders: boolean;
  initialFolder: string;
  initialScrollTop: number;
  sort: SortOrder;
  filter: FileFilter;
  onError: (message: string | null) => void;
}

const NOTHING: Selection = new Set();

/** One folder's contents, with the sorting, filtering, selection and scrolling of its list. */
export function useFolderListing<T extends FileEntry>({
  fetchListing,
  hideFolders,
  initialFolder,
  initialScrollTop,
  sort,
  filter,
  onError,
}: FolderListingOptions<T>) {
  const { query, clear: clearFilter } = filter;
  const [folder, setFolder] = useState(initialFolder);
  const [entries, setEntries] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [selection, setSelection] = useState(NOTHING);

  const files = useMemo(
    () => sortEntries(hideFolders ? entries.filter((e) => !e.isDirectory) : entries, sort),
    [entries, hideFolders, sort],
  );
  const shown = useMemo(() => filterEntries(files, query), [files, query]);
  const scroll = useScrollWindow(shown.length, initialScrollTop);
  const { scrollToTop } = scroll;

  const latestRequest = useRef(0);
  const shownFolder = useRef(initialFolder);
  /** The folder being loaded, or the shown one when nothing is loading. */
  const wantedFolder = useRef(initialFolder);

  const show = useCallback((nextFolder: string, nextEntries: T[]) => {
    shownFolder.current = nextFolder;
    wantedFolder.current = nextFolder;
    setFolder(nextFolder);
    setEntries(nextEntries);
    setLoading(false);
  }, []);

  /** Show another folder. Resolves to false when it failed or a newer request replaced it. */
  const load = useCallback(
    async (target: string, { keepScroll = false } = {}): Promise<boolean> => {
      const request = ++latestRequest.current;
      wantedFolder.current = target;
      setLoading(true);
      onError(null);
      setSelection(NOTHING);
      clearFilter();
      if (!keepScroll) scrollToTop();

      const result = await fetchListing(target);
      if (request !== latestRequest.current) return false;
      if (!result.success) {
        wantedFolder.current = shownFolder.current;
        onError(result.error);
        setLoading(false);
        return false;
      }
      show(result.folder, result.entries);
      return true;
    },
    [fetchListing, onError, clearFilter, scrollToTop, show],
  );

  /** Reload `target` after changing it, unless the user has moved on to another folder. */
  const refresh = useCallback(
    async (target: string, options?: { keepScroll?: boolean }) => {
      if (wantedFolder.current === target) await load(target, options);
    },
    [load],
  );

  const reset = useCallback(() => {
    latestRequest.current++;
    setSelection(NOTHING);
    show('', []);
  }, [show]);

  const previousQuery = useRef(query);
  useEffect(() => {
    if (previousQuery.current === query) return;
    previousQuery.current = query;
    scrollToTop();
  }, [query, scrollToTop]);

  // Actions apply to the whole selection, so an entry must not stay selected while hidden.
  useEffect(() => {
    const names = shown.map((entry) => entry.name);
    setSelection((prev) => keepListed(prev, names));
  }, [shown]);

  const click = (entry: T, event: MouseEvent) => {
    const names = shown.map(({ name }) => name);
    const modifiers = { toggle: event.ctrlKey || event.metaKey, range: event.shiftKey };
    setSelection((prev) => selectionAfterClick(prev, names, entry.name, modifiers));
  };

  const selectOnly = useCallback((entry: T) => setSelection(new Set([entry.name])), []);

  return {
    folder,
    /** Everything in the folder, including what the list hides. */
    entries,
    /** What the list shows without a filter. */
    files,
    /** `files` after filtering. */
    shown,
    loading,
    selection,
    scroll,
    load,
    refresh,
    reset,
    click,
    selectOnly,
  };
}

export type FolderListing<T extends FileEntry> = ReturnType<typeof useFolderListing<T>>;
