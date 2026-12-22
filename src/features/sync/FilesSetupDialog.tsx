import React, { useState } from 'react';
import { ServerFolderList } from './ServerFolderList';
import { SyncDialog } from './SyncDialog';
import type { FilesSetup } from './use-file-sync';
import { WorkspaceField } from './WorkspaceField';

interface FilesSetupDialogProps {
  initialWorkspace: string;
  onConfirm: (setup: FilesSetup) => void;
  onCancel: () => void;
}

export const FilesSetupDialog: React.FC<FilesSetupDialogProps> = ({
  initialWorkspace,
  onConfirm,
  onCancel,
}) => {
  const [workspacePath, setWorkspacePath] = useState(initialWorkspace);
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);

  return (
    <SyncDialog
      title="Configure Files Sync"
      confirmText="Enable Files Sync"
      confirmClass="bg-warning hover:opacity-90"
      canConfirm={workspacePath !== '' && selectedFolders.length > 0}
      onConfirm={() => onConfirm({ workspacePath, selectedFolders })}
      onCancel={onCancel}
    >
      <WorkspaceField value={workspacePath} onChange={setWorkspacePath} />

      <div>
        <label className="block text-sm font-medium text-theme-text mb-1">
          Select Folders to Sync
        </label>
        <ServerFolderList className="max-h-48 divide-y divide-slate-100 dark:divide-slate-800">
          {(folder) => (
            <label
              key={folder}
              className="flex items-center gap-2 p-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedFolders.includes(folder)}
                onChange={(e) =>
                  setSelectedFolders(
                    e.target.checked
                      ? [...selectedFolders, folder]
                      : selectedFolders.filter((selected) => selected !== folder),
                  )
                }
                className="rounded border-input-light dark:border-input-dark"
              />
              <span className="text-sm text-theme-text">{folder}</span>
            </label>
          )}
        </ServerFolderList>
        <p className="text-xs text-slate-500 mt-1">{selectedFolders.length} folder(s) selected</p>
      </div>

      <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg text-xs text-warning">
        <div className="flex items-start gap-2">
          <span className="material-icons-round text-sm mt-0.5">info</span>
          <div>
            <p className="font-medium">No automatic polling</p>
            <p>
              Files sync only happens when you click Refresh. This prevents overloading the server
              with large folders.
            </p>
          </div>
        </div>
      </div>
    </SyncDialog>
  );
};
