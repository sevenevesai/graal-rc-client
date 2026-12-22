import { useEffect, useRef, useState } from 'react';
import { useStableCallback } from '../../lib/use-stable-callback';
import { normalizeFolder } from './paths';
import type { FileFilter } from './use-file-filter';
import type { ServerBrowser } from './use-server-browser';

const HIGHLIGHT_DURATION_MS = 2_000;

interface LinkedFileOptions {
  /** False until the server browser can open folders. */
  ready: boolean;
  /** Server folder to open. */
  folderPath: string | undefined;
  /** File in it to scroll to and highlight. */
  fileName: string | undefined;
  server: ServerBrowser;
  filter: FileFilter;
  /** Bring the file list into view. */
  showList: () => void;
  onRevealed: (() => void) | undefined;
}

/** Follows links from elsewhere in the app, such as a file name in chat. */
export function useLinkedFile(options: LinkedFileOptions): { highlightedName: string | null } {
  const { ready, folderPath, fileName, server, filter } = options;
  const { listing } = server;
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [highlightedName, setHighlightedName] = useState<string | null>(null);

  const follow = useStableCallback(async (path: string, name: string | undefined) => {
    options.showList();
    const folder = normalizeFolder(path);
    if (folder !== listing.folder && !(await server.open(folder))) return;
    if (!name) return;
    filter.clear();
    setPendingName(name);
  });

  const followedPath = useRef<string>();
  useEffect(() => {
    if (!ready || !folderPath) return;
    // The file name is withdrawn once revealed; that must not pull the user back to the folder.
    if (!fileName && followedPath.current === folderPath) return;
    followedPath.current = folderPath;
    void follow(folderPath, fileName);
  }, [ready, folderPath, fileName, follow]);

  const reveal = useStableCallback((name: string) => {
    const row = listing.shown.findIndex((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (row !== -1) {
      const entry = listing.shown[row];
      listing.selectOnly(entry);
      listing.scroll.centerRow(row);
      setHighlightedName(entry.name);
    }
    options.onRevealed?.();
  });

  const canReveal = !listing.loading && filter.query === '';
  useEffect(() => {
    if (pendingName === null || !canReveal) return;
    setPendingName(null);
    reveal(pendingName);
  }, [pendingName, canReveal, reveal]);

  useEffect(() => {
    if (highlightedName === null) return;
    const timer = setTimeout(() => setHighlightedName(null), HIGHLIGHT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [highlightedName]);

  return { highlightedName };
}
