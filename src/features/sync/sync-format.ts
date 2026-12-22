import type { SyncProgress } from '../../../shared/sync';

const MINUTE_MS = 60 * 1000;
/** After this long without a sync, the local copy may well be out of date. */
const STALE_SYNC_MS = 24 * 60 * MINUTE_MS;

export function formatTime(timestamp: number): string {
  return timestamp ? new Date(timestamp).toLocaleString() : 'Never';
}

export function isSyncStale(timestamp: number): boolean {
  return timestamp > 0 && Date.now() - timestamp > STALE_SYNC_MS;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < MINUTE_MS) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / MINUTE_MS)}m ${Math.floor((ms % MINUTE_MS) / 1000)}s`;
}

export function formatNextPoll(timestamp: number): string {
  if (!timestamp) return 'Off';
  const remaining = timestamp - Date.now();
  return remaining > 0 ? `${Math.ceil(remaining / MINUTE_MS)}m` : 'Soon';
}

export function progressPercent({ itemsCompleted, itemsTotal }: SyncProgress): number {
  return itemsTotal === 0 ? 0 : Math.min(100, Math.round((itemsCompleted / itemsTotal) * 100));
}
