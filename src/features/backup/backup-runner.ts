/**
 * State of the running backup. It lives outside the panel, because a backup goes on, and finishes,
 * while another tool is open.
 */
import { useSyncExternalStore } from 'react';
import type { BackupPhase, BackupProgress, BackupRequest } from '../../../shared/backup';
import { invoke, onEvent } from '../../lib/ipc';

export interface BackupRunState {
  readonly phase: 'idle' | BackupPhase;
  /** What is being processed, or where the finished backup was saved. */
  readonly currentFile: string;
  readonly filesCompleted: number;
  readonly filesTotal: number;
  readonly errors: readonly string[];
  readonly isCancelling: boolean;
}

const IDLE: BackupRunState = {
  phase: 'idle',
  currentFile: '',
  filesCompleted: 0,
  filesTotal: 0,
  errors: [],
  isCancelling: false,
};

let state = IDLE;
const listeners = new Set<() => void>();

function update(changes: Partial<BackupRunState>): void {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBackupRun(): BackupRunState {
  return useSyncExternalStore(subscribe, () => state);
}

export function isRunning({ phase }: BackupRunState): boolean {
  return phase === 'scanning' || phase === 'downloading' || phase === 'archiving';
}

let latestRun = 0;

export async function startBackup(request: BackupRequest): Promise<void> {
  const run = ++latestRun;
  // A cancelled backup can still be winding down when the next one starts.
  const finish = (changes: Partial<BackupRunState>) => {
    if (run === latestRun) update({ ...changes, isCancelling: false });
  };

  update({ ...IDLE, phase: 'scanning', currentFile: 'Preparing backup...' });
  const stopListening = onEvent('backup-progress', applyProgress);
  try {
    const result = await invoke('backup-start', request);
    if (result.success) finish({ phase: 'complete', currentFile: result.outputPath });
    else finish({ phase: 'error', errors: [result.error] });
  } catch (error) {
    finish({ phase: 'error', errors: [String(error)] });
  } finally {
    stopListening();
  }
}

export function cancelBackup(): void {
  if (state.isCancelling) return;
  update({ isCancelling: true });
  invoke('backup-cancel').catch((error: unknown) => {
    console.error('Could not cancel the backup:', error);
    update({ isCancelling: false });
  });
}

/** Return to the start after a backup finished or failed. */
export function dismissBackup(): void {
  // A cancelled backup that is still winding down must not bring its outcome back.
  latestRun++;
  update(IDLE);
}

function applyProgress(progress: BackupProgress): void {
  // Downloads that were already under way still report after a cancel.
  if (!isRunning(state)) return;
  // Completion is left to the result of `backup-start`, which knows where the backup was saved.
  if (progress.phase === 'complete') return;
  update(progress.phase === 'error' ? { ...progress, isCancelling: false } : progress);
}
