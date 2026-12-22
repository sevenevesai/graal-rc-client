import { useCallback, useEffect, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { toConfig, toEntries, type HookEntry } from './hook-entries';

const DEFAULT_TIMEOUT_SECONDS = 30;
const MIN_TIMEOUT_SECONDS = 5;
const MAX_TIMEOUT_SECONDS = 300;

/** The hooks of the current workspace, edited locally until they are saved. */
export function useAutomationConfig(serverName: string) {
  const [phase, setPhase] = useState<'loading' | 'no-workspace' | 'ready'>('loading');
  const [entries, setEntries] = useState<HookEntry[]>([]);
  const [timeoutSeconds, setTimeoutSeconds] = useState(DEFAULT_TIMEOUT_SECONDS);
  const [savedConfig, setSavedConfig] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await invoke('automation-get-config');
    if (!result.success) {
      setPhase('no-workspace');
      return;
    }
    const loaded = toEntries(result.config);
    const timeout = result.config.hooks.timeoutSeconds;
    setEntries(loaded);
    setTimeoutSeconds(timeout);
    setSavedConfig(JSON.stringify(toConfig(loaded, timeout)));
    setPhase('ready');
  }, []);

  useEffect(() => void load(), [load, serverName]);

  const save = async (next: HookEntry[] = entries) => {
    setIsSaving(true);
    const config = toConfig(next, timeoutSeconds);
    const result = await invoke('automation-save-config', { config });
    if (result.success) setSavedConfig(JSON.stringify(config));
    else console.error('[Automation] Could not save the hooks:', result.error);
    setIsSaving(false);
  };

  return {
    phase,
    entries,
    setEntries,
    timeoutSeconds,
    setTimeoutSeconds: (seconds: number) =>
      setTimeoutSeconds(
        Math.min(
          MAX_TIMEOUT_SECONDS,
          Math.max(MIN_TIMEOUT_SECONDS, seconds || DEFAULT_TIMEOUT_SECONDS),
        ),
      ),
    hasChanges: JSON.stringify(toConfig(entries, timeoutSeconds)) !== savedConfig,
    isSaving,
    save,
    reload: load,
  };
}
