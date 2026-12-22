import React from 'react';
import { invoke } from '../../lib/ipc';
import { getExternalEditor } from './external-editor';

const BUTTON_CLASS = 'p-1 hover:bg-hover-light dark:hover:bg-hover-dark rounded';

/** The workspace path with buttons to open it. */
export const WorkspaceFooter: React.FC<{ workspacePath: string }> = ({ workspacePath }) => {
  const editor = getExternalEditor();

  const openFolder = async () => {
    const result = await invoke('sync-open-workspace', { path: workspacePath });
    if (!result.success) console.error('[Sync] Could not open the workspace:', result.error);
  };

  return (
    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-theme-border">
      <span className="truncate flex-1" title={workspacePath}>
        {workspacePath}
      </span>
      <div className="flex items-center gap-1 ml-2">
        {editor && (
          <button
            onClick={() => void editor.open(workspacePath)}
            className={`${BUTTON_CLASS} text-primary`}
            title={`Open in ${editor.label}`}
          >
            <span className="material-icons-round text-sm">code</span>
          </button>
        )}
        <button onClick={() => void openFolder()} className={BUTTON_CLASS} title="Open folder">
          <span className="material-icons-round text-sm">folder_open</span>
        </button>
      </div>
    </div>
  );
};
