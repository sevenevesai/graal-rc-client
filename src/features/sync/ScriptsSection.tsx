import React, { useState } from 'react';
import type { ScriptsConfig, ScriptsStatus } from '../../../shared/sync';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NoAccessCard } from './NoAccessCard';
import { ScriptsSetupDialog } from './ScriptsSetupDialog';
import { SyncProblems } from './SyncProblems';
import { SyncProgressCard } from './SyncProgressCard';
import { SyncResultCard } from './SyncResultCard';
import { SectionButton, SetupPrompt, StatGrid, SyncSection, type Stat } from './SyncSection';
import { WorkspaceFooter } from './WorkspaceFooter';
import { formatNextPoll, formatTime, isSyncStale } from './sync-format';
import type { ScriptSyncState } from './use-script-sync';

type OpenDialog = 'setup' | 'disable' | null;

export const ScriptsSection: React.FC<{ sync: ScriptSyncState }> = ({ sync }) => {
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const { config, status, isSyncing } = sync;
  const closeDialog = () => setOpenDialog(null);

  return (
    <SyncSection
      title="Scripts"
      icon="code"
      iconClass="text-purple-500"
      isActive={status?.enabled ?? false}
      tutorialId="sync-scripts-section"
      actions={
        config?.enabled && (
          <>
            <SectionButton
              icon="refresh"
              title="Refresh from server"
              onClick={() => void sync.refresh()}
              disabled={isSyncing}
              isSpinning={isSyncing}
            />
            <SectionButton
              icon="stop"
              title="Disable scripts sync"
              onClick={() => setOpenDialog('disable')}
              isDanger
            />
          </>
        )
      }
    >
      {isSyncing && <SyncProgressCard label="Syncing Scripts" progress={sync.progress} />}
      {!config?.enabled && !isSyncing && (
        <SetupPrompt
          icon="code_off"
          text="Scripts sync not configured"
          buttonText="Configure Scripts Sync"
          buttonClass="bg-purple-500 hover:bg-purple-600"
          onSetUp={() => setOpenDialog('setup')}
          tutorialId="sync-scripts-enable"
        />
      )}
      <SyncProblems error={sync.error} failedUploads={status?.failedUploads ?? []} />
      {config?.enabled && <ActiveScripts sync={sync} config={config} />}

      {openDialog === 'setup' && (
        <ScriptsSetupDialog
          initialWorkspace={config?.workspacePath ?? ''}
          onCancel={closeDialog}
          onConfirm={(setup) => {
            closeDialog();
            void sync.setUp(setup);
          }}
        />
      )}
      <ConfirmDialog
        isOpen={openDialog === 'disable'}
        title="Disable Scripts Sync?"
        message="This will stop watching for script changes and disable auto-polling."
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

const ActiveScripts: React.FC<{ sync: ScriptSyncState; config: ScriptsConfig }> = ({
  sync,
  config,
}) => {
  const { status, result, isSyncing } = sync;
  const noAccess = status?.noAccess ?? [];
  const isFilterOn = config.respectFolderRights !== false;
  return (
    <>
      <StatGrid stats={scriptStats(config, status)} />
      {(noAccess.length > 0 || !isFilterOn) && (
        <NoAccessCard
          scripts={noAccess}
          isFilterOn={isFilterOn}
          isSyncing={isSyncing}
          onRecheck={() => void sync.recheckAccess()}
          onFilterChange={(isOn) => void sync.setRespectFolderRights(isOn)}
        />
      )}
      {result && !isSyncing && <SyncResultCard result={result} />}
      <WorkspaceFooter workspacePath={config.workspacePath} />
    </>
  );
};

function scriptStats(config: ScriptsConfig, status: ScriptsStatus | null): Stat[] {
  const lastSync = status?.lastSync ?? 0;
  return [
    { label: 'Scripts', value: status?.scriptsCount ?? 0 },
    { label: 'Uploads', value: status?.totalUploads ?? 0, valueClass: 'text-success' },
    { label: 'Downloads', value: status?.totalDownloads ?? 0, valueClass: 'text-info' },
    {
      label: 'Last sync',
      value: formatTime(lastSync),
      valueClass: isSyncStale(lastSync) ? 'text-warning' : undefined,
    },
    { label: 'Polling', value: config.enablePolling ? `${config.pollIntervalMinutes}m` : 'Off' },
    {
      label: 'Next poll',
      value: config.enablePolling ? formatNextPoll(status?.nextPoll ?? 0) : 'Off',
    },
  ];
}
