import { useEffect } from 'react';
import type { FilesConfig, FilesStatus } from '../../../shared/sync';
import { invoke, onEvent } from '../../lib/ipc';
import { useSyncArea } from './use-sync-area';

const REQUESTS = {
  loadConfig: () => invoke('sync-files-config'),
  loadStatus: () => invoke('sync-files-status'),
};

export type FilesSetup = Pick<FilesConfig, 'workspacePath' | 'selectedFolders'>;
export type FolderSelection = Pick<FilesConfig, 'selectedFolders' | 'excludedFolders'>;

export function useFileSync(serverName: string) {
  const area = useSyncArea<FilesConfig, FilesStatus>(REQUESTS);
  const { config, setStatus, updateProgress, setError, reload, runSync } = area;

  useEffect(
    () =>
      onEvent('sync-event', (event) => {
        if (event.type === 'files-status') setStatus(event.data);
        else if (event.type === 'files-progress') updateProgress(event.data);
      }),
    [setStatus, updateProgress],
  );

  return {
    ...area,

    setUp: (setup: FilesSetup) =>
      runSync(async () => {
        const result = await invoke('sync-files-setup', setup);
        if (!result.success) return result;
        await invoke('sync-save-workspace', { serverName, workspacePath: setup.workspacePath });
        return invoke('sync-files-enable');
      }),

    refresh: () => runSync(() => invoke('sync-files-refresh')),

    /** Save the folder choice. Added folders are downloaded right away. */
    saveFolders: async (selection: FolderSelection) => {
      const isNew = (folder: string) => !config?.selectedFolders.includes(folder);
      const saved = await invoke('sync-files-update-config', selection);
      if (!saved.success) setError(saved.error);
      if (saved.success && selection.selectedFolders.some(isNew)) {
        await runSync(() => invoke('sync-files-refresh'));
      } else {
        await reload();
      }
    },

    disable: async () => {
      await invoke('sync-files-disable');
      await reload();
    },
  };
}

export type FileSyncState = ReturnType<typeof useFileSync>;
