import React, { useState } from 'react';
import type { FilesConfig, FilesStatus } from '../../../shared/sync';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EditFoldersDialog } from './EditFoldersDialog';
import { FilesSetupDialog } from './FilesSetupDialog';
import { SyncProblems } from './SyncProblems';
import { SyncProgressCard } from './SyncProgressCard';
import { SyncResultCard } from './SyncResultCard';
import { SectionButton, SetupPrompt, StatGrid, SyncSection, type Stat } from './SyncSection';
import { WorkspaceFooter } from './WorkspaceFooter';
import { formatTime, isSyncStale } from './sync-format';
import type { FileSyncState } from './use-file-sync';

type OpenDialog = 'setup' | 'folders' | 'disable' | null;

interface FilesSectionProps {
  sync: FileSyncState;
  /** Suggested when file sync has no workspace of its own yet. */
  scriptsWorkspace: string | undefined;
}

export const FilesSection: React.FC<FilesSectionProps> = ({ sync, scriptsWorkspace }) => {
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const { config, status, isSyncing } = sync;
  const closeDialog = () => setOpenDialog(null);

  return (
    <SyncSection
      title="Files"
      icon="folder"
      iconClass="text-warning"
      isActive={status?.enabled ?? false}
      actions={
        config?.enabled && (
          <>
            <SectionButton
              icon="edit"
              title="Edit folders"
              onClick={() => setOpenDialog('folders')}
              disabled={isSyncing}
            />
            <SectionButton
              icon="refresh"
              title="Refresh from server"
              onClick={() => void sync.refresh()}
              disabled={isSyncing}
              isSpinning={isSyncing}
            />
            <SectionButton
              icon="stop"
              title="Disable files sync"
              onClick={() => setOpenDialog('disable')}
              isDanger
            />
          </>
        )
      }
    >
      {isSyncing && <SyncProgressCard label="Syncing Files" progress={sync.progress} />}
      {!config?.enabled && !isSyncing && (
        <SetupPrompt
          icon="folder_off"
          text="Files sync not configured"
          buttonText="Configure Files Sync"
          buttonClass="bg-warning hover:opacity-90"
          onSetUp={() => setOpenDialog('setup')}
        />
      )}
      <SyncProblems error={sync.error} failedUploads={status?.failedUploads ?? []} />
      {config?.enabled && <ActiveFiles sync={sync} config={config} />}

      {openDialog === 'setup' && (
        <FilesSetupDialog
          initialWorkspace={scriptsWorkspace ?? config?.workspacePath ?? ''}
          onCancel={closeDialog}
          onConfirm={(setup) => {
            closeDialog();
            void sync.setUp(setup);
          }}
        />
      )}
      {openDialog === 'folders' && config && (
        <EditFoldersDialog
          current={config}
          onCancel={closeDialog}
          onSave={(selection) => {
            closeDialog();
            void sync.saveFolders(selection);
          }}
        />
      )}
      <ConfirmDialog
        isOpen={openDialog === 'disable'}
        title="Disable Files Sync?"
        message="This will stop watching for file changes."
        confirmText="Disable"
        danger
        onConfirm={() => {
          closeDialog();
          void sync.disable();
        }}
        onCancel={closeDialog}
      />
    </SyncSection>
  );
};

const ActiveFiles: React.FC<{ sync: FileSyncState; config: FilesConfig }> = ({ sync, config }) => (
  <>
    <StatGrid stats={fileStats(sync.status)} />
    <div className="flex flex-wrap gap-1">
      {config.selectedFolders.map((folder) => (
        <span
          key={folder}
          className="px-2 py-0.5 text-xs bg-inset-light dark:bg-inset-dark text-theme-muted rounded"
        >
          {folder}
        </span>
      ))}
    </div>
    {config.excludedFolders.length > 0 && (
      <div className="text-xs text-danger">
        <span className="font-medium">Excluded:</span>{' '}
        {config.excludedFolders.map((folder) => folder.split('/').pop()).join(', ')}
      </div>
    )}
    {sync.result && !sync.isSyncing && <SyncResultCard result={sync.result} />}
    <WorkspaceFooter workspacePath={config.workspacePath} />
  </>
);

function fileStats(status: FilesStatus | null): Stat[] {
  const lastSync = status?.lastSync ?? 0;
  return [
    { label: 'Folders', value: status?.foldersCount ?? 0 },
    { label: 'Files', value: status?.filesCount ?? 0 },
    {
      label: 'Last sync',
      value: formatTime(lastSync),
      valueClass: isSyncStale(lastSync) ? 'text-warning' : undefined,
    },
    { label: 'Uploads', value: status?.totalUploads ?? 0, valueClass: 'text-success' },
    { label: 'Downloads', value: status?.totalDownloads ?? 0, valueClass: 'text-info' },
  ];
}
