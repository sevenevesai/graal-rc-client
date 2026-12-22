import type { ContextMenuItem } from '../../components/SmartContextMenu';

const counted = (label: string, count: number) => (count > 1 ? `${label} (${count})` : label);

interface MenuActions {
  /** How many entries the action applies to. */
  count: number;
  onRename: () => void;
  onDelete: () => void;
}

interface ServerMenuActions extends MenuActions {
  onDownload: () => void;
  /** Present when a single level is selected and there is an editor for it. */
  onOpenInLevelEditor?: () => void;
}

interface LocalMenuActions extends MenuActions {
  onShowInExplorer: () => void;
  /** Present when a server folder is open to upload into. */
  onUpload?: () => void;
}

const renameItem = (onClick: () => void): ContextMenuItem => ({
  id: 'rename',
  label: 'Rename',
  icon: 'edit',
  onClick,
});

const deleteItem = (count: number, onClick: () => void): ContextMenuItem => ({
  id: 'delete',
  label: counted('Delete', count),
  icon: 'delete',
  danger: true,
  onClick,
});

const DIVIDER: ContextMenuItem = { id: 'divider', divider: true };

export function serverFileMenu(actions: ServerMenuActions): ContextMenuItem[] {
  const { count, onDownload, onOpenInLevelEditor, onRename, onDelete } = actions;
  return [
    {
      id: 'download',
      label: counted('Download', count),
      icon: 'download',
      onClick: onDownload,
    },
    ...(onOpenInLevelEditor
      ? [
          {
            id: 'open-level-editor',
            label: 'Open in Level Editor',
            icon: 'map',
            onClick: onOpenInLevelEditor,
          },
        ]
      : []),
    renameItem(onRename),
    DIVIDER,
    deleteItem(count, onDelete),
  ];
}

export function localFileMenu(actions: LocalMenuActions): ContextMenuItem[] {
  const { count, onShowInExplorer, onUpload, onRename, onDelete } = actions;
  return [
    {
      id: 'open-explorer',
      label: 'Open in Explorer',
      icon: 'open_in_new',
      onClick: onShowInExplorer,
    },
    ...(onUpload
      ? [
          {
            id: 'upload-to-server',
            label: counted('Upload to Server', count),
            icon: 'cloud_upload',
            onClick: onUpload,
          },
        ]
      : []),
    DIVIDER,
    renameItem(onRename),
    deleteItem(count, onDelete),
  ];
}
