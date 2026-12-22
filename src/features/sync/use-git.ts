import { useCallback, useEffect, useState } from 'react';
import type { GitConfig, GitInfo } from '../../../shared/git';
import { invoke, onEvent } from '../../lib/ipc';

const ACTIONS = {
  init: () => invoke('automation-git-init'),
  commit: () => invoke('automation-git-commit'),
  pull: () => invoke('automation-git-pull'),
  push: () => invoke('automation-git-push'),
  removeRemote: () => invoke('automation-git-remove-remote'),
};

export type GitAction = keyof typeof ACTIONS | 'setRemote';

/** The git repository of the sync workspace and the settings for automatic commits. */
export function useGit() {
  const [info, setInfo] = useState<GitInfo | null>(null);
  const [config, setConfig] = useState<GitConfig | null>(null);
  const [savedConfig, setSavedConfig] = useState<GitConfig | null>(null);
  const [running, setRunning] = useState<GitAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Both requests fail while the workspace is still being set up. The section then stays empty
  // and asks again when the user opens it.
  const reloadInfo = useCallback(async () => {
    const result = await invoke('automation-git-info');
    if (result.success) setInfo(result.info);
  }, []);
  const reload = useCallback(async () => {
    const result = await invoke('git-get-config');
    if (result.success) {
      setConfig(result.config);
      setSavedConfig(result.config);
    }
    await reloadInfo();
  }, [reloadInfo]);

  useEffect(() => void reload(), [reload]);
  useEffect(() => onEvent('git-event', () => void reloadInfo()), [reloadInfo]);

  /** Resolves to whether the request succeeded. */
  const run = async (
    action: GitAction,
    request: () => Promise<{ success: true } | { success: false; error: string }>,
  ): Promise<boolean> => {
    setRunning(action);
    setError(null);
    const result = await request();
    if (!result.success) setError(result.error);
    await reloadInfo();
    setRunning(null);
    return result.success;
  };

  return {
    info,
    config,
    running,
    error,
    hasUnsavedConfig: JSON.stringify(config) !== JSON.stringify(savedConfig),
    reload,
    reloadInfo,
    editConfig: (changes: Partial<GitConfig>) =>
      setConfig((current) => current && { ...current, ...changes }),
    saveConfig: async () => {
      if (!config) return;
      const result = await invoke('git-save-config', { config });
      if (result.success) setSavedConfig(config);
      else setError(result.error);
    },
    setRemote: (url: string) =>
      run('setRemote', () => invoke('automation-git-add-remote', { url })),
    act: (action: keyof typeof ACTIONS) => run(action, ACTIONS[action]),
  };
}

export type GitState = ReturnType<typeof useGit>;
