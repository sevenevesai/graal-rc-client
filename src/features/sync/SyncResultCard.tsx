import React, { useState } from 'react';
import type { SyncResult } from '../../../shared/sync';
import { formatDuration } from './sync-format';

const MAX_ERRORS_SHOWN = 50;

export const SyncResultCard: React.FC<{ result: SyncResult }> = ({ result }) => (
  <div className="p-3 bg-surface-light dark:bg-surface-dark rounded-lg text-sm">
    <div className="flex items-center justify-between mb-1">
      <p className="text-theme-muted">Last sync:</p>
      {result.duration > 0 && (
        <span className="text-xs text-slate-400">{formatDuration(result.duration)}</span>
      )}
    </div>
    <div className="flex flex-wrap gap-3">
      <span className="text-info">{result.downloaded} downloaded</span>
      <span className="text-slate-500">{result.skipped} skipped</span>
      {result.retried > 0 && <span className="text-warning">{result.retried} retried</span>}
    </div>
    {result.errors.length > 0 && <ErrorList errors={result.errors} />}
  </div>
);

const ErrorList: React.FC<{ errors: string[] }> = ({ errors }) => {
  const [isOpen, setIsOpen] = useState(false);
  const hidden = errors.length - MAX_ERRORS_SHOWN;
  return (
    <div className="mt-2">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-xs text-danger hover:text-danger"
      >
        <span className="material-icons-round text-xs">
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
        {errors.length} error(s)
      </button>
      {isOpen && (
        <div className="mt-2 p-2 bg-danger/10 border border-danger/30 rounded text-xs text-danger max-h-32 overflow-auto">
          {errors.slice(0, MAX_ERRORS_SHOWN).map((error, i) => (
            <div key={i} className="truncate py-0.5" title={error}>
              {error}
            </div>
          ))}
          {hidden > 0 && <div className="text-slate-500 mt-1">...and {hidden} more</div>}
        </div>
      )}
    </div>
  );
};
