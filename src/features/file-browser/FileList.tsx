import { useLayoutEffect, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { FileRow } from './FileRow';
import { ROW_HEIGHT_PX } from './row-window';
import type { BrowserContext, FileEntry } from './types';
import type { FolderListing } from './use-folder-listing';

interface FileListProps<T extends FileEntry> {
  pane: BrowserContext;
  listing: FolderListing<T>;
  /** Shown when there are no rows. */
  empty: ReactNode;
  highlightedName: string | null;
  busyName: string | null;
  renamingName: string | null;
  details?: (entry: T) => ReactNode;
  onRename: (name: string, newName: string) => void;
  onCancelRename: () => void;
  onOpen: (entry: T) => void;
  onContextMenu: (event: MouseEvent, entry: T) => void;
  onDragStart: (event: DragEvent, entry: T) => void;
  onDragEnd: () => void;
}

/** The scrolling list of one pane. Only the rows in view are rendered. */
export function FileList<T extends FileEntry>(props: FileListProps<T>) {
  const { listing, empty } = props;
  const { scroll, loading, shown, entries } = listing;
  const { attach } = scroll;
  const hasRows = !loading && shown.length > 0;

  // Not in `Rows`: a child's effects run before the container ref of its parent is set.
  useLayoutEffect(() => (hasRows ? attach() : undefined), [hasRows, attach, entries]);

  return (
    <div
      ref={scroll.containerRef}
      className="flex-1 overflow-y-auto"
      // Replacing the rows with the spinner scrolls to the top, which is not the user's doing.
      onScroll={loading ? undefined : scroll.onScroll}
    >
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <span className="material-icons-round text-2xl text-gray-300 dark:text-slate-600 animate-spin">
            sync
          </span>
        </div>
      ) : shown.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-gray-400 dark:text-slate-500">
          <div className="text-center">{empty}</div>
        </div>
      ) : (
        <Rows {...props} />
      )}
    </div>
  );
}

function Rows<T extends FileEntry>(props: FileListProps<T>) {
  const { pane, listing, highlightedName, busyName, renamingName } = props;
  const { shown, selection } = listing;
  const { start, end } = listing.scroll;

  return (
    <div className="relative" style={{ height: shown.length * ROW_HEIGHT_PX }}>
      {shown.slice(start, end).map((entry, offset) => (
        <FileRow
          key={entry.name}
          pane={pane}
          entry={entry}
          index={start + offset}
          isSelected={selection.has(entry.name)}
          isHighlighted={highlightedName === entry.name}
          isBusy={busyName === entry.name}
          isRenaming={renamingName === entry.name}
          details={props.details?.(entry)}
          onRename={(newName) => props.onRename(entry.name, newName)}
          onCancelRename={props.onCancelRename}
          onClick={(event) => listing.click(entry, event)}
          onDoubleClick={() => props.onOpen(entry)}
          onContextMenu={(event) => props.onContextMenu(event, entry)}
          onDragStart={(event) => props.onDragStart(event, entry)}
          onDragEnd={props.onDragEnd}
        />
      ))}
    </div>
  );
}
