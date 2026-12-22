import { ActivityLog } from './ActivityLog';
import { ColumnHeader, PaneSwitch } from './FileListHeader';
import { FilterBox } from './FilterBox';
import { LocalFileList } from './LocalFileList';
import { ServerFileList } from './ServerFileList';
import { StatusBar } from './StatusBar';
import type { FileBrowser } from './use-file-browser';

interface FileListPaneProps {
  browser: FileBrowser;
  onOpenInLevelEditor?: (path: string) => void;
}

/** The right-hand side of the panel. Files dropped on it from the desktop are uploaded. */
export function FileListPane({ browser, onOpenInLevelEditor }: FileListPaneProps) {
  const { context, server, local, filter, activity } = browser;
  const { files, shown, selection } = context === 'server' ? server.listing : local.listing;
  const showLog = activity.entries.length > 0;

  return (
    <div
      ref={filter.areaRef}
      tabIndex={-1}
      className="flex-1 flex flex-col bg-background-light dark:bg-background-dark relative outline-none"
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(event) => {
        event.preventDefault();
        void browser.transfers.uploadDropped([...event.dataTransfer.files]);
      }}
    >
      <PaneSwitch
        context={context}
        serverFolder={server.listing.folder}
        localFolder={local.listing.folder}
        onChange={browser.showPane}
      />
      <ColumnHeader context={context} sort={browser.sort} onSort={browser.setSort} />

      {context === 'server' ? (
        <ServerFileList browser={browser} onOpenInLevelEditor={onOpenInLevelEditor} />
      ) : (
        <LocalFileList browser={browser} />
      )}

      <FilterBox
        filter={filter}
        shownCount={shown.length}
        totalCount={files.length}
        bottomInset={showLog ? activity.height : 0}
      />
      {showLog && <ActivityLog log={activity} />}
      <StatusBar files={files} shownCount={shown.length} selectedCount={selection.size} />
    </div>
  );
}
