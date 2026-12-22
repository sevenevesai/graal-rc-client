import { useState } from 'react';
import { BackupActions } from './BackupActions';
import { BackupHistory } from './BackupHistory';
import { backupContents, countScripts } from './backup-config';
import { FoldersSection } from './FoldersSection';
import { OutputOptions } from './OutputOptions';
import { RestoreFilesDialog } from './RestoreFilesDialog';
import { RestoreScriptsDialog } from './RestoreScriptsDialog';
import { ScriptsSection } from './ScriptsSection';
import { SectionTabs } from './SectionTabs';
import { useBackupActions } from './use-backup-actions';
import { usePanelState } from './use-panel-state';
import { useServerLists } from './use-server-lists';

interface BackupPanelProps {
  serverName: string;
  ncConnected: boolean;
}

export function BackupPanel({ serverName, ncConnected }: BackupPanelProps) {
  const panel = usePanelState(serverName);
  const { state, update, updateConfig } = panel;
  const lists = useServerLists(panel, ncConnected);
  const actions = useBackupActions(panel);
  const [showHistory, setShowHistory] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const { scripts, folders } = backupContents(state.section, state.config, state.scripts);
  const isEmpty = countScripts(scripts) + folders.length === 0;

  const renderContent = () => {
    if (lists.isLoading) return <LoadingIndicator />;
    if (showHistory) return <BackupHistory onClose={() => setShowHistory(false)} />;
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <SectionTabs
          section={state.section}
          ncConnected={ncConnected}
          onSelect={(section) => update({ section })}
          onRestore={() => setIsRestoring(true)}
        />
        <div className="flex-1 overflow-auto p-4">
          {state.section === 'scripts' ? (
            <ScriptsSection
              config={state.config}
              scripts={state.scripts}
              ncConnected={ncConnected}
              onChange={updateConfig}
            />
          ) : (
            <FoldersSection
              config={state.config}
              folders={state.folders}
              expandedFolders={state.expandedFolders}
              showFilters={showFilters}
              onChange={updateConfig}
              onExpandedChange={(expandedFolders) => update({ expandedFolders })}
            />
          )}
        </div>
        <OutputOptions
          config={state.config}
          estimate={state.estimate}
          onChange={updateConfig}
          onBrowse={actions.browseOutput}
        />
        <BackupActions
          canStart={!isEmpty}
          isEstimating={actions.isEstimating}
          error={actions.error ?? lists.error}
          onStart={actions.start}
          onEstimate={actions.estimate}
          onOpenOutput={actions.openOutput}
        />
      </div>
    );
  };

  return (
    <>
      <div
        data-panel="backup"
        className="h-full flex flex-col bg-background-light dark:bg-background-dark"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-theme-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
              <span className="material-icons-round text-orange-600 dark:text-orange-400">
                backup
              </span>
            </div>
            <div>
              <h2 className="font-semibold text-theme-text">Backup</h2>
              <p className="text-xs text-slate-500">Export scripts and files</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HeaderToggle
              icon="history"
              title="Backup History"
              isActive={showHistory}
              onClick={() => setShowHistory(!showHistory)}
            />
            <HeaderToggle
              icon="settings"
              title="Settings"
              isActive={showFilters}
              onClick={() => setShowFilters(!showFilters)}
            />
          </div>
        </div>
        {renderContent()}
      </div>

      {isRestoring && state.section === 'scripts' && (
        <RestoreScriptsDialog
          existing={state.scripts}
          onClose={() => setIsRestoring(false)}
          onRestored={lists.refreshScripts}
        />
      )}
      {isRestoring && state.section === 'folders' && (
        <RestoreFilesDialog onClose={() => setIsRestoring(false)} />
      )}
    </>
  );
}

function HeaderToggle(props: {
  icon: string;
  title: string;
  isActive: boolean;
  onClick: () => void;
}) {
  const background = props.isActive
    ? 'bg-inset-light dark:bg-inset-dark'
    : 'hover:bg-slate-100 dark:hover:bg-slate-800';
  return (
    <button
      onClick={props.onClick}
      className={`p-2 rounded-lg transition-colors ${background}`}
      title={props.title}
    >
      <span className="material-icons-round text-slate-500">{props.icon}</span>
    </button>
  );
}

function LoadingIndicator() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="flex items-center gap-3">
        <span className="material-icons-round text-2xl text-primary animate-spin">refresh</span>
        <span className="text-slate-500">Loading...</span>
      </div>
    </div>
  );
}
