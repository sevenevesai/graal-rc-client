import React, { useState } from 'react';
import { SyncDialog } from './SyncDialog';
import type { ScriptsSetup } from './use-script-sync';
import { WorkspaceField } from './WorkspaceField';

const DEFAULT_POLL_INTERVAL_MINUTES = 15;

interface ScriptsSetupDialogProps {
  initialWorkspace: string;
  onConfirm: (setup: ScriptsSetup) => void;
  onCancel: () => void;
}

export const ScriptsSetupDialog: React.FC<ScriptsSetupDialogProps> = ({
  initialWorkspace,
  onConfirm,
  onCancel,
}) => {
  const [workspacePath, setWorkspacePath] = useState(initialWorkspace);
  const [enablePolling, setEnablePolling] = useState(true);
  const [pollIntervalMinutes, setPollIntervalMinutes] = useState(DEFAULT_POLL_INTERVAL_MINUTES);

  return (
    <SyncDialog
      title="Configure Scripts Sync"
      confirmText="Enable Scripts Sync"
      confirmClass="bg-purple-500 hover:bg-purple-600"
      canConfirm={workspacePath !== ''}
      onConfirm={() => onConfirm({ workspacePath, enablePolling, pollIntervalMinutes })}
      onCancel={onCancel}
    >
      <WorkspaceField
        value={workspacePath}
        onChange={setWorkspacePath}
        hint="Scripts will sync to weapons/, classes/, npcs/ subfolders"
      />

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-theme-text">Auto-poll for changes</p>
          <p className="text-xs text-slate-500">Check for new scripts periodically</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={enablePolling}
            onChange={(e) => setEnablePolling(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-slate-200 peer-focus:ring-2 peer-focus:ring-purple-300 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500" />
        </label>
      </div>

      {enablePolling && (
        <div>
          <label className="block text-sm font-medium text-theme-text mb-1">
            Poll interval (minutes)
          </label>
          <input
            type="number"
            value={pollIntervalMinutes}
            onChange={(e) => setPollIntervalMinutes(Number(e.target.value))}
            min={1}
            max={60}
            className="w-24 px-3 py-2 text-sm bg-surface-light dark:bg-surface-dark border border-theme-border rounded-lg"
          />
        </div>
      )}
    </SyncDialog>
  );
};
