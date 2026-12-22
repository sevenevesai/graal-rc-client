import { useEffect } from 'react';
import type { ScriptsConfig, ScriptsStatus } from '../../../shared/sync';
import { invoke, onEvent } from '../../lib/ipc';
import { useSyncArea } from './use-sync-area';

const REQUESTS = {
  loadConfig: () => invoke('sync-scripts-config'),
  loadStatus: () => invoke('sync-scripts-status'),
};

export type ScriptsSetup = Pick<
  ScriptsConfig,
  'workspacePath' | 'enablePolling' | 'pollIntervalMinutes'
>;

export function useScriptSync(serverName: string) {
  const area = useSyncArea<ScriptsConfig, ScriptsStatus>(REQUESTS);
  const { setStatus, updateProgress, setError, reload, runSync } = area;

  useEffect(
    () =>
      onEvent('sync-event', (event) => {
        if (event.type === 'scripts-status') setStatus(event.data);
        else if (event.type === 'scripts-progress') updateProgress(event.data);
      }),
    [setStatus, updateProgress],
  );

  const updateConfig = async (changes: Partial<ScriptsConfig>) => {
    const result = await invoke('sync-scripts-update-config', changes);
    if (!result.success) setError(result.error);
    await reload();
  };

  return {
    ...area,

    setUp: ({ workspacePath, ...polling }: ScriptsSetup) =>
      runSync(async () => {
        const setup = await invoke('sync-scripts-setup', { workspacePath });
        if (!setup.success) return setup;
        await invoke('sync-scripts-update-config', polling);
        await invoke('sync-save-workspace', { serverName, workspacePath });
        return invoke('sync-scripts-enable');
      }),

    refresh: () => runSync(() => invoke('sync-scripts-refresh')),

    recheckAccess: () => runSync(() => invoke('sync-scripts-recheck-access')),

    setRespectFolderRights: (respectFolderRights: boolean) => updateConfig({ respectFolderRights }),

    disable: async () => {
      await invoke('sync-scripts-disable');
      await reload();
    },
  };
}

export type ScriptSyncState = ReturnType<typeof useScriptSync>;
