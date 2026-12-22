import { useEffect, useMemo } from 'react';
import type { FileBrowserSavedState } from './saved-state';
import type { ActivityLogState } from './use-activity-log';
import type { FileTabs } from './use-file-tabs';
import type { LocalBrowser } from './use-local-browser';
import type { ServerBrowser } from './use-server-browser';
import type { SidebarState } from './use-sidebar-layout';

/** Scrolling and typing change the state continuously; it is reported once they pause. */
const REPORT_DELAY_MS = 300;

interface SavedStateSources {
  server: ServerBrowser;
  local: LocalBrowser;
  tabs: FileTabs;
  activity: ActivityLogState;
  sidebar: SidebarState;
}

/** Report the state that should survive switching to another tool. */
export function useSavedState(
  { server, local, tabs, activity, sidebar }: SavedStateSources,
  onChange: ((state: FileBrowserSavedState) => void) | undefined,
): void {
  const { folder: currentPath } = server.listing;
  const { folder: localCurrentPath } = local.listing;
  const { scrollTop } = server.listing.scroll;
  const { scrollTop: localScrollTop } = local.listing.scroll;
  const activeTabPath = tabs.active?.path ?? null;

  const state = useMemo<FileBrowserSavedState>(
    () => ({
      currentPath,
      expandedFolders: [...server.expanded],
      scrollTop,
      localRootPath: local.root,
      localCurrentPath,
      localExpandedFolders: [...local.expanded],
      localScrollTop,
      openTabs: tabs.tabs,
      activeTabPath,
      activityLog: activity.entries,
      activityLogHeight: activity.height,
      sidebar: sidebar.layout,
    }),
    [
      currentPath,
      server.expanded,
      scrollTop,
      local.root,
      localCurrentPath,
      local.expanded,
      localScrollTop,
      tabs.tabs,
      activeTabPath,
      activity.entries,
      activity.height,
      sidebar.layout,
    ],
  );

  useEffect(() => {
    if (!onChange) return;
    const timer = setTimeout(() => onChange(state), REPORT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, onChange]);
}
