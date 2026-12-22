import { useEffect, useRef, useState } from 'react';
import { useStableCallback } from '../../lib/use-stable-callback';
import type { SortOrder } from './listing';
import { normalizeFolder } from './paths';
import type { FileBrowserSavedState } from './saved-state';
import type { BrowserContext } from './types';
import { useActivityLog } from './use-activity-log';
import { useDownloads } from './use-downloads';
import { useFileDrag, type DragPayload } from './use-file-drag';
import { useFileFilter } from './use-file-filter';
import { useFileTabs } from './use-file-tabs';
import { useLinkedFile } from './use-linked-file';
import { useLocalBrowser } from './use-local-browser';
import { useSavedState } from './use-saved-state';
import { useServerBrowser } from './use-server-browser';
import { useSidebarLayout } from './use-sidebar-layout';
import { useTransfers } from './use-transfers';

export interface FileBrowserOptions {
  initialPath?: string;
  targetFile?: string;
  onNavigationComplete?: () => void;
  savedState?: FileBrowserSavedState;
  onStateChange?: (state: FileBrowserSavedState) => void;
  downloadFolder?: string;
}

const BY_NAME: SortOrder = { column: 'name', direction: 'asc' };

/** The panel's state and actions. The two panes share one sort order and one filter. */
export function useFileBrowser(options: FileBrowserOptions) {
  const { savedState: saved, initialPath, downloadFolder } = options;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState<BrowserContext>('server');
  const [sort, setSort] = useState(BY_NAME);

  const tabs = useFileTabs(saved, setError);
  const filter = useFileFilter(tabs.active === null);
  const server = useServerBrowser({ saved, sort, filter, onError: setError });
  const local = useLocalBrowser({ saved, downloadFolder, sort, filter, onError: setError });
  const activity = useActivityLog(saved);
  const sidebar = useSidebarLayout(saved?.sidebar);
  const downloads = useDownloads(downloadFolder, setError);
  const transfers = useTransfers({
    server,
    local,
    showPane: setContext,
    log: activity.add,
    onError: setError,
  });

  const drop = (payload: DragPayload, pane: BrowserContext, folder: string) => {
    if (payload.from === 'local') {
      if (pane === 'server') void transfers.copyToServer(payload.entries, folder);
      return;
    }
    if (pane === 'local') void transfers.copyToLocal(payload.names, payload.folder, folder);
    else if (folder !== payload.folder) void server.move(payload.names, payload.folder, folder);
  };
  const drag = useFileDrag(drop);

  const start = useStableCallback(async () => {
    if (await server.connect()) {
      if (activity.entries.length === 0) activity.add('File browser ready');
      const savedFolder = saved?.currentPath;
      const folder = initialPath ? normalizeFolder(initialPath) : savedFolder;
      if (folder) await server.open(folder, { keepScroll: folder === savedFolder });
    }
    setReady(true);
  });
  const started = useRef(false);
  useEffect(() => {
    // Strict mode runs effects twice, and starting sends requests to the server.
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  const { highlightedName } = useLinkedFile({
    ready,
    folderPath: initialPath,
    fileName: options.targetFile,
    server,
    filter,
    showList: () => tabs.activate(null),
    onRevealed: options.onNavigationComplete,
  });

  useSavedState({ server, local, tabs, activity, sidebar }, options.onStateChange);

  const openServerFolder = (folder: string) => {
    setContext('server');
    if (folder !== server.listing.folder) void server.open(folder);
  };

  const openLocalFolder = async (folder: string) => {
    if (await local.listing.load(folder)) setContext('local');
  };

  const chooseLocalRoot = async () => {
    if (await local.chooseRoot()) setContext('server');
  };

  return {
    ready,
    error,
    dismissError: () => setError(null),
    context,
    showPane: setContext,
    sort,
    setSort,
    filter,
    tabs,
    server,
    local,
    activity,
    sidebar,
    downloads,
    transfers,
    drag,
    highlightedName,
    openServerFolder,
    openLocalFolder,
    chooseLocalRoot,
  };
}

export type FileBrowser = ReturnType<typeof useFileBrowser>;
