import React from 'react';
import { FilesSection } from './FilesSection';
import { GitSection } from './GitSection';
import { ScriptsSection } from './ScriptsSection';
import { useFileSync } from './use-file-sync';
import { useSavedWorkspace } from './use-saved-workspace';
import { useScriptSync } from './use-script-sync';

interface SyncPanelProps {
  serverName: string;
  ncConnected: boolean;
}

export const SyncPanel: React.FC<SyncPanelProps> = ({ serverName, ncConnected }) => {
  const scripts = useScriptSync(serverName);
  const files = useFileSync(serverName);
  const isLoading = useSavedWorkspace(serverName, () =>
    Promise.all([scripts.reload(), files.reload()]),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex items-center gap-3 text-slate-500">
          <span className="material-icons-round animate-spin">sync</span>
          <span>Loading sync status...</span>
        </div>
      </div>
    );
  }

  const workspacePath = scripts.config?.workspacePath ?? files.config?.workspacePath;
  return (
    <div data-panel="sync" className="h-full overflow-auto p-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-lg font-semibold text-theme-text">Server Sync</h1>
          <p className="text-sm text-slate-500">Sync scripts and files with the server</p>
        </div>

        <ScriptsSection sync={scripts} />
        <FilesSection sync={files} scriptsWorkspace={scripts.config?.workspacePath} />
        {workspacePath && <GitSection key={workspacePath} />}

        {!ncConnected && (
          <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg text-sm text-warning">
            <div className="flex items-center gap-2">
              <span className="material-icons-round text-sm">warning</span>
              NC not connected. Scripts sync requires NC connection.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
