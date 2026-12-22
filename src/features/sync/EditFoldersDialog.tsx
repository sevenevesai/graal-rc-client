import React, { useState } from 'react';
import { FolderTreeItem, type FolderTree } from './FolderTreeItem';
import { ServerFolderList } from './ServerFolderList';
import { SyncDialog } from './SyncDialog';
import type { FolderSelection } from './use-file-sync';
import { useSubfolders } from './use-server-folders';

interface EditFoldersDialogProps {
  current: FolderSelection;
  onSave: (selection: FolderSelection) => void;
  onCancel: () => void;
}

const toggled = (folders: string[], folder: string) =>
  folders.includes(folder) ? folders.filter((other) => other !== folder) : [...folders, folder];

export const EditFoldersDialog: React.FC<EditFoldersDialogProps> = ({
  current,
  onSave,
  onCancel,
}) => {
  const [selected, setSelected] = useState(current.selectedFolders);
  const [excluded, setExcluded] = useState(current.excludedFolders);
  const { subfolders, loadSubfolders } = useSubfolders();

  const tree: FolderTree = {
    selected,
    excluded,
    subfolders,
    loadSubfolders,
    toggleSelected: (folder) => {
      setSelected(toggled(selected, folder));
      if (selected.includes(folder)) {
        setExcluded(excluded.filter((other) => !other.startsWith(`${folder}/`)));
      }
    },
    toggleExcluded: (folder) => setExcluded(toggled(excluded, folder)),
  };
  const addedCount = selected.filter((name) => !current.selectedFolders.includes(name)).length;

  return (
    <SyncDialog
      title="Edit Synced Folders"
      subtitle="Click arrows to expand and exclude subfolders"
      widthClass="max-w-lg"
      confirmText="Save Changes"
      confirmClass="bg-warning hover:opacity-90"
      canConfirm={selected.length > 0}
      onConfirm={() => onSave({ selectedFolders: selected, excludedFolders: excluded })}
      onCancel={onCancel}
    >
      <div>
        <ServerFolderList className="max-h-80">
          {(folder) => <FolderTreeItem key={folder} tree={tree} folder={folder} />}
        </ServerFolderList>
        <div className="flex justify-between text-xs text-slate-500 mt-1">
          <span>
            {selected.length} folder(s) selected
            {addedCount > 0 && <span className="text-success ml-1">(+{addedCount} new)</span>}
          </span>
          {excluded.length > 0 && <span className="text-danger">{excluded.length} excluded</span>}
        </div>
      </div>

      <div className="p-3 bg-info/10 border border-info/30 rounded-lg text-xs text-info">
        <div className="flex items-start gap-2">
          <span className="material-icons-round text-sm mt-0.5">info</span>
          <p>
            Expand folders to exclude specific subfolders. Excluded folders and their contents will
            not sync.
          </p>
        </div>
      </div>
    </SyncDialog>
  );
};
