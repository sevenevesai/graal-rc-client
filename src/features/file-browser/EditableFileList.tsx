import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SmartContextMenu, type ContextMenuItem } from '../../components/SmartContextMenu';
import { FileList } from './FileList';
import type { BrowserContext, FileEntry } from './types';
import type { DragPayload, FileDrag } from './use-file-drag';
import type { FolderListing } from './use-folder-listing';

/** An entry that was right-clicked, with everything an action on it applies to. */
interface MenuTarget<T> {
  entry: T;
  /** The selection if `entry` is part of it, else just `entry`. */
  targets: T[];
}

interface EditableFileListProps<T extends FileEntry> {
  pane: BrowserContext;
  listing: FolderListing<T>;
  empty: ReactNode;
  drag: FileDrag;
  highlightedName?: string | null;
  busyName?: string | null;
  details?: (entry: T) => ReactNode;
  menu: (
    target: MenuTarget<T>,
    actions: { count: number; onRename: () => void; onDelete: () => void },
  ) => ContextMenuItem[];
  deletePrompt: (count: number) => string;
  dragPayload: (targets: T[]) => DragPayload;
  onOpen: (entry: T) => void;
  onRename: (name: string, newName: string) => void;
  onDelete: (names: string[]) => void;
}

/** A file list with a context menu, renaming in place and confirmed deletion. */
export function EditableFileList<T extends FileEntry>(props: EditableFileListProps<T>) {
  const { pane, listing, drag, empty, details, onOpen, onRename, onDelete } = props;
  const [menu, setMenu] = useState<(MenuTarget<T> & { x: number; y: number }) | null>(null);
  const [renamingName, setRenamingName] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);

  const targetsFor = (entry: T): T[] =>
    listing.selection.has(entry.name)
      ? listing.shown.filter(({ name }) => listing.selection.has(name))
      : [entry];

  const menuItems = ({ entry, targets }: MenuTarget<T>) =>
    props.menu(
      { entry, targets },
      {
        count: targets.length,
        onRename: () => setRenamingName(entry.name),
        onDelete: () => setPendingDelete(targets.map(({ name }) => name)),
      },
    );

  return (
    <>
      <FileList
        pane={pane}
        listing={listing}
        empty={empty}
        details={details}
        highlightedName={props.highlightedName ?? null}
        busyName={props.busyName ?? null}
        renamingName={renamingName}
        onRename={(name, newName) => {
          setRenamingName(null);
          if (newName && newName !== name) onRename(name, newName);
        }}
        onCancelRename={() => setRenamingName(null)}
        onOpen={onOpen}
        onContextMenu={(event, entry) => {
          event.preventDefault();
          if (!listing.selection.has(entry.name)) listing.selectOnly(entry);
          setMenu({ x: event.clientX, y: event.clientY, entry, targets: targetsFor(entry) });
        }}
        onDragStart={(event, entry) => drag.start(event, props.dragPayload(targetsFor(entry)))}
        onDragEnd={drag.end}
      />

      {menu && (
        <SmartContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu)}
          onClose={() => setMenu(null)}
        />
      )}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Delete Files"
        message={props.deletePrompt(pendingDelete?.length ?? 0)}
        confirmText="Delete"
        danger
        onConfirm={() => {
          if (pendingDelete) onDelete(pendingDelete);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
