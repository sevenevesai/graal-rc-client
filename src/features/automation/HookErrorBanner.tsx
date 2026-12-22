import React from 'react';
import type { AutomationStatus } from '../../../shared/automation';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MAX_ERROR_LENGTH = 120;

function formatEventTime(timestamp: number): string {
  const age = Date.now() - timestamp;
  if (age < MINUTE_MS) return 'just now';
  if (age < HOUR_MS) return `${Math.floor(age / MINUTE_MS)}m ago`;
  return new Date(timestamp).toLocaleTimeString();
}

/** Shown while the most recent hook is one that failed. */
export const HookErrorBanner: React.FC<{ status: AutomationStatus | null }> = ({ status }) => {
  if (status?.lastResult !== 'error') return null;
  return (
    <div className="border border-danger/30 bg-danger/10 rounded-lg p-3 flex items-center gap-3">
      <span className="material-icons-round text-lg text-danger">error</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-theme-text">{status.lastEvent} failed</span>
          {status.lastEventTime !== null && (
            <span className="text-xs text-slate-400">{formatEventTime(status.lastEventTime)}</span>
          )}
        </div>
        {status.lastError && (
          <p className="text-xs text-danger truncate mt-0.5" title={status.lastError}>
            {status.lastError.split('\n')[0].slice(0, MAX_ERROR_LENGTH)}
          </p>
        )}
      </div>
    </div>
  );
};
