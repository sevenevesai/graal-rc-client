import type { CSSProperties, ReactNode } from 'react';
import { FolderTree } from './FolderTree';
import type { BrowserContext } from './types';
import type { DropHandlers, FileDrag } from './use-file-drag';
import type { LocalBrowser } from './use-local-browser';
import type { ServerBrowser } from './use-server-browser';
import type { SidebarState } from './use-sidebar-layout';

interface SidebarSectionProps {
  title: string;
  collapsed: boolean;
  style: CSSProperties;
  headerDrop: DropHandlers;
  onToggle: () => void;
  action?: ReactNode;
  children: ReactNode;
}

function SidebarSection(props: SidebarSectionProps) {
  const { title, collapsed, style, headerDrop, onToggle, action, children } = props;
  return (
    <div className="flex flex-col min-h-[32px] overflow-hidden" style={style}>
      <div
        className="px-3 py-1.5 border-b border-theme-border bg-surface-light dark:bg-surface-dark flex items-center gap-1 cursor-pointer select-none flex-shrink-0"
        onClick={onToggle}
        {...headerDrop}
      >
        <span className="material-icons-round text-sm text-gray-400 dark:text-slate-500">
          {collapsed ? 'chevron_right' : 'expand_more'}
        </span>
        <span className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider flex-1">
          {title}
        </span>
        {action}
      </div>
      {!collapsed && children}
    </div>
  );
}

interface FolderSidebarProps {
  context: BrowserContext;
  server: ServerBrowser;
  local: LocalBrowser;
  sidebar: SidebarState;
  drag: FileDrag;
  onOpenServerFolder: (path: string) => void;
  onOpenLocalFolder: (path: string) => void;
  onChooseLocalRoot: () => void;
}

export function FolderSidebar(props: FolderSidebarProps) {
  const { context, server, local, sidebar, drag } = props;
  const { serverCollapsed, localCollapsed } = sidebar.layout;

  return (
    <div
      ref={sidebar.containerRef}
      className="w-64 border-r border-theme-border flex flex-col bg-surface-light dark:bg-surface-dark/50"
    >
      <SidebarSection
        title="Server Folders"
        collapsed={serverCollapsed}
        style={sidebar.serverStyle}
        onToggle={() => sidebar.setServerCollapsed(!serverCollapsed)}
        headerDrop={drag.headerHandlers('server', serverCollapsed, () =>
          sidebar.setServerCollapsed(false),
        )}
      >
        <FolderTree
          pane="server"
          rows={server.tree}
          expanded={server.expanded}
          selectedPath={context === 'server' ? server.listing.folder : null}
          drag={drag}
          onSelect={props.onOpenServerFolder}
          onToggle={server.toggle}
          onExpand={server.expand}
        />
      </SidebarSection>

      {sidebar.canResize && (
        <div
          className="h-1 bg-gray-200 dark:bg-slate-700 hover:bg-primary/50 cursor-ns-resize transition-colors flex-shrink-0"
          onMouseDown={sidebar.startResize}
        />
      )}

      <SidebarSection
        title="Local"
        collapsed={localCollapsed}
        style={sidebar.localStyle}
        onToggle={() => sidebar.setLocalCollapsed(!localCollapsed)}
        headerDrop={drag.headerHandlers('local', localCollapsed, () =>
          sidebar.setLocalCollapsed(false),
        )}
        action={
          <button
            onClick={(event) => {
              event.stopPropagation();
              props.onChooseLocalRoot();
            }}
            className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"
            title="Change local root folder"
          >
            <span className="material-icons-round text-sm">settings</span>
          </button>
        }
      >
        <FolderTree
          pane="local"
          rows={local.tree}
          expanded={local.expanded}
          selectedPath={context === 'local' ? local.listing.folder : null}
          drag={drag}
          onSelect={props.onOpenLocalFolder}
          onToggle={local.toggle}
          onExpand={local.expand}
        />
      </SidebarSection>
    </div>
  );
}
