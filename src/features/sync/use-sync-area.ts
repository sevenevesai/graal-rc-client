import { useCallback, useState } from 'react';
import type { SyncProgress, SyncResult } from '../../../shared/sync';

interface Failure {
  success: false;
  error: string;
}
type Outcome<T> = Promise<({ success: true } & T) | Failure>;

interface SyncAreaRequests<Config, Status> {
  loadConfig: () => Outcome<{ config: Config | null }>;
  loadStatus: () => Outcome<{ status: Status }>;
}

export interface SyncAreaState<Config, Status> {
  readonly config: Config | null;
  readonly status: Status | null;
  readonly progress: SyncProgress | null;
  /** The last sync started from this panel. */
  readonly result: SyncResult | null;
  readonly isSyncing: boolean;
  /** Why the last action failed. */
  readonly error: string | null;
  setStatus: (status: Status) => void;
  updateProgress: (progress: SyncProgress) => void;
  setError: (error: string | null) => void;
  reload: () => Promise<void>;
  /** Run a sync that `start` begins, and show its outcome. */
  runSync: (start: () => Outcome<{ result: SyncResult }>) => Promise<void>;
}

/** State that the scripts and files sections share. `requests` must not change between renders. */
export function useSyncArea<Config, Status>(
  requests: SyncAreaRequests<Config, Status>,
): SyncAreaState<Config, Status> {
  const [config, setConfig] = useState<Config | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [configResult, statusResult] = await Promise.all([
      requests.loadConfig(),
      requests.loadStatus(),
    ]);
    if (configResult.success) setConfig(configResult.config);
    if (statusResult.success) setStatus(statusResult.status);
  }, [requests]);

  // Syncs also start in the main process, by polling, so progress events decide what is shown.
  const updateProgress = useCallback((next: SyncProgress) => {
    setProgress(next);
    setIsSyncing(next.phase === 'running');
  }, []);

  const runSync = async (start: () => Outcome<{ result: SyncResult }>) => {
    setIsSyncing(true);
    setProgress(null);
    setError(null);
    const outcome = await start();
    if (outcome.success) setResult(outcome.result);
    else setError(outcome.error);
    setIsSyncing(false);
    await reload();
  };

  return {
    config,
    status,
    progress,
    result,
    isSyncing,
    error,
    setStatus,
    updateProgress,
    setError,
    reload,
    runSync,
  };
}
