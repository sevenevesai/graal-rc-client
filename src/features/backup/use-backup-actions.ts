import { useState } from 'react';
import { ESTIMATED_SCRIPT_BYTES } from '../../../shared/backup';
import { invoke } from '../../lib/ipc';
import { backupContents, countScripts } from './backup-config';
import { startBackup } from './backup-runner';
import type { PanelStateModel } from './use-panel-state';

/** What the panel's buttons do. Failures end up in `error`. */
export function useBackupActions({ state, update, updateConfig }: PanelStateModel) {
  const [isEstimating, setIsEstimating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    const { outputPath, createZip, scriptExportFormat } = state.config;
    if (!outputPath) {
      setError('Please select an output folder');
      return;
    }
    setError(null);
    const contents = backupContents(state.section, state.config, state.scripts);
    void startBackup({ ...contents, outputPath, createZip, scriptExportFormat });
  };

  const estimate = async () => {
    const { scripts, ...files } = backupContents(state.section, state.config, state.scripts);
    const scriptCount = countScripts(scripts);
    if (files.folders.length === 0) {
      update({ estimate: { files: scriptCount, size: scriptCount * ESTIMATED_SCRIPT_BYTES } });
      return;
    }
    update({ estimate: null });
    setIsEstimating(true);
    const result = await invoke('backup-estimate', { ...files, scriptCount });
    if (result.success) update({ estimate: { files: result.files, size: result.size } });
    else setError(`Could not estimate the backup: ${result.error}`);
    setIsEstimating(false);
  };

  const browseOutput = async () => {
    const result = await invoke('backup-browse-output');
    if (!result.success) setError(result.error);
    else if (result.path) updateConfig({ outputPath: result.path });
  };

  const openOutput = async () => {
    const result = await invoke('backup-open-folder', { path: state.config.outputPath });
    if (!result.success) setError(result.error);
  };

  return { start, estimate, browseOutput, openOutput, isEstimating, error };
}
