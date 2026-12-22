import { useEffect, useState } from 'react';
import type { BackupHistoryEntry } from '../../../shared/backup';
import { invoke } from '../../lib/ipc';
import { formatFileSize } from '../../lib/format';

export function BackupHistory({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<BackupHistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void invoke('backup-get-history').then((result) => {
      if (result.success) setEntries(result.history);
      else setError(result.error);
    });
  }, []);

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-theme-text">Backup History</h3>
        <button onClick={onClose} className="text-sm text-primary hover:underline">
          Back to Backup
        </button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {entries?.length === 0 && (
        <div className="text-center py-12 text-slate-500">
          <span className="material-icons-round text-4xl mb-2">history</span>
          <p>No backup history yet</p>
        </div>
      )}
      <div className="space-y-2">
        {entries?.map((entry) => (
          <HistoryRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function HistoryRow({ entry }: { entry: BackupHistoryEntry }) {
  return (
    <div className="p-3 bg-surface-light dark:bg-surface-dark rounded-lg border border-theme-border">
      <div className="flex items-center justify-between">
        <span className="font-medium text-sm">{entry.serverName}</span>
        <span className="text-xs text-slate-500">{new Date(entry.timestamp).toLocaleString()}</span>
      </div>
      <div className="flex items-center gap-4 mt-1 text-xs text-slate-500">
        <span>{entry.itemCount} items</span>
        <span>{formatFileSize(entry.size)}</span>
        <span>{formatDuration(entry.duration)}</span>
      </div>
      <div className="text-xs text-slate-400 mt-1 truncate" title={entry.path}>
        {entry.path}
      </div>
    </div>
  );
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  return minutes > 0 ? `${minutes}m ${totalSeconds % 60}s` : `${totalSeconds}s`;
}
