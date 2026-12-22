import type { ReactNode } from 'react';
import type { SnapshotEntry, SnapshotListing } from '../../../shared/backup';
import { formatFileSize } from '../../lib/format';
import type { SnapshotSelection } from './use-snapshots';

interface SnapshotListProps {
  /** Null while loading. */
  listing: SnapshotListing | null;
  error: string | null;
  selection: SnapshotSelection | null;
  onSelect: (selection: SnapshotSelection) => void;
}

export function SnapshotList({ listing, error, selection, onSelect }: SnapshotListProps) {
  const item = (location: SnapshotSelection['location'], entry: SnapshotEntry, label: string) => (
    <SnapshotItem
      key={entry.stamp}
      label={label}
      entry={entry}
      isSelected={selection?.location === location && selection.stamp === entry.stamp}
      onClick={() => onSelect({ location, stamp: entry.stamp })}
    />
  );

  return (
    <div className="w-72 flex-shrink-0 border-r border-theme-border overflow-y-auto bg-gray-50 dark:bg-slate-950/50">
      {error && (
        <div className="m-3 px-3 py-2 bg-danger/10 border border-danger/30 rounded text-xs text-danger">
          {error}
        </div>
      )}
      {!listing && !error && (
        <div className="p-4 text-sm text-gray-500 dark:text-slate-500 flex items-center gap-2">
          <span className="material-icons-round text-base animate-spin">sync</span>
          Loading snapshots…
        </div>
      )}
      {listing && !listing.original && listing.history.length === 0 && (
        <div className="p-4 text-sm text-gray-500 dark:text-slate-500">
          No prior snapshots. They&apos;re captured automatically before each save.
        </div>
      )}
      {listing?.original && (
        <SnapshotGroup label="Original">
          {item('original', listing.original, 'First read')}
        </SnapshotGroup>
      )}
      {listing && listing.history.length > 0 && (
        <SnapshotGroup label={`History (${listing.history.length})`}>
          {listing.history.map((entry) => item('history', entry, formatTimestamp(entry.mtime)))}
        </SnapshotGroup>
      )}
    </div>
  );
}

function SnapshotGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="px-2 pt-3">
      <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-500">
        {label}
      </div>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

function SnapshotItem(props: {
  label: string;
  entry: SnapshotEntry;
  isSelected: boolean;
  onClick: () => void;
}) {
  const { label, entry, isSelected, onClick } = props;
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-md border transition-colors ${
        isSelected
          ? 'bg-info/10 border-info/40'
          : 'bg-surface-light dark:bg-surface-dark border-transparent hover:border-gray-300 dark:hover:border-slate-600'
      }`}
    >
      <div className={`text-sm font-medium ${isSelected ? 'text-info' : 'text-theme-text'}`}>
        {label}
      </div>
      <div className="text-[11px] text-gray-500 dark:text-slate-500 flex items-center gap-2 mt-0.5">
        <span>{formatFileSize(entry.sizeBytes)}</span>
        <span>·</span>
        <span>{entry.formats.join(' / ')}</span>
      </div>
    </button>
  );
}

function formatTimestamp(ms: number): string {
  const time = new Date(ms);
  const day = time.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return `${day} ${time.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}
