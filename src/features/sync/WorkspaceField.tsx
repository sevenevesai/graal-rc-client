import React from 'react';
import { invoke } from '../../lib/ipc';

interface WorkspaceFieldProps {
  value: string;
  onChange: (workspacePath: string) => void;
  hint?: string;
}

export const WorkspaceField: React.FC<WorkspaceFieldProps> = ({ value, onChange, hint }) => {
  const browse = async () => {
    const result = await invoke('sync-browse-workspace');
    if (result.success) onChange(result.path);
  };
  return (
    <div>
      <label className="block text-sm font-medium text-theme-text mb-1">Workspace Folder</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Select folder..."
          className="flex-1 px-3 py-2 text-sm bg-surface-light dark:bg-surface-dark border border-theme-border rounded-lg"
        />
        <button
          onClick={() => void browse()}
          className="px-3 py-2 bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg"
          data-tutorial="sync-browse-workspace"
        >
          <span className="material-icons-round text-sm">folder</span>
        </button>
      </div>
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
};
