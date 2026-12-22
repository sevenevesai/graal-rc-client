import React from 'react';
import type { SyncProgress } from '../../../shared/sync';
import { progressPercent } from './sync-format';

interface SyncProgressCardProps {
  label: string;
  /** Null right after the user started a sync. */
  progress: SyncProgress | null;
}

export const SyncProgressCard: React.FC<SyncProgressCardProps> = ({ label, progress }) => {
  const hasCounted = progress !== null && progress.itemsTotal > 0;
  return (
    <div className="p-4 bg-info/10 border border-info/30 rounded-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-info animate-spin text-sm">sync</span>
          <span className="font-medium text-info">{label}</span>
        </div>
        {hasCounted && <span className="text-sm text-info">{progressPercent(progress)}%</span>}
      </div>
      {hasCounted ? (
        <ItemProgress progress={progress} />
      ) : (
        <p className="text-xs text-info mt-2">
          {progress?.step ?? 'Starting...'}
          {progress?.currentItem && ` (${progress.currentItem})`}
        </p>
      )}
    </div>
  );
};

const ItemProgress: React.FC<{ progress: SyncProgress }> = ({ progress }) => (
  <>
    <div className="w-full h-2 bg-info/25 rounded-full overflow-hidden my-2">
      <div
        className="h-full bg-info transition-all duration-300"
        style={{ width: `${progressPercent(progress)}%` }}
      />
    </div>

    <div className="flex items-center justify-between text-xs text-info">
      <span className="truncate max-w-[180px]" title={progress.currentItem}>
        {progress.step}: {progress.currentItem || '...'}
      </span>
      <span>
        {progress.itemsCompleted} / {progress.itemsTotal}
      </span>
    </div>

    <div className="flex gap-4 mt-2 text-xs">
      <span className="text-info">{progress.downloaded} downloaded</span>
      <span className="text-slate-500">{progress.skipped} skipped</span>
      {progress.errors > 0 && <span className="text-danger">{progress.errors} errors</span>}
    </div>
  </>
);
