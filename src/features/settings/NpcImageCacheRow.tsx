import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { PathPicker, SettingRow } from './SettingsControls';

interface CacheStats {
  count: number;
  roots: string[];
  toonslabDetected: boolean;
}

/**
 * Level-editor NPC image index: the auto-detected client folder plus an optional
 * extra folder. The index rebuilds when the extra folder changes; the button
 * covers files added on disk afterwards.
 */
export const NpcImageCacheRow: React.FC<{
  value: string;
  onBrowse: () => void;
  onClear: () => void;
}> = ({ value, onBrowse, onClear }) => {
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [rebuilding, setRebuilding] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const result = await invoke('local-image-cache-stats');
      setStats({
        count: result.count,
        roots: result.roots,
        toonslabDetected: result.toonslabDetected,
      });
    } catch (e) {
      console.error('Failed to read image cache stats:', e);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const rebuild = useCallback(async () => {
    setRebuilding(true);
    try {
      await invoke('local-image-cache-init', { extraFolder: value });
      await refresh();
    } catch (e) {
      console.error('Failed to rebuild image cache:', e);
    } finally {
      setRebuilding(false);
    }
  }, [value, refresh]);

  return (
    <SettingRow
      label="NPC Image Cache (Level Editor)"
      description="Local folders the editor scans to render NPC sprites without hitting the server. The Toonslab GraalOnline Worlds folder is auto-detected on Windows."
      stacked
    >
      <div className="space-y-2">
        <PathPicker
          value={value}
          placeholder="Optional: extra folder (e.g. C:\Games\Graal\levels\images)"
          onBrowse={onBrowse}
          onClear={onClear}
        />
        <div className="flex items-center justify-between text-xs text-theme-muted">
          <div className="space-y-0.5">
            <div className={stats?.toonslabDetected ? 'text-emerald-500' : 'text-slate-500'}>
              {stats?.toonslabDetected
                ? '✓ Toonslab Worlds detected'
                : '— Toonslab Worlds not found'}
            </div>
            <div className="tabular-nums">
              {stats
                ? `${stats.count.toLocaleString()} image${stats.count === 1 ? '' : 's'} indexed across ${stats.roots.length} folder${stats.roots.length === 1 ? '' : 's'}`
                : 'Index not built'}
            </div>
          </div>
          <button
            onClick={rebuild}
            disabled={rebuilding}
            className="px-2.5 py-1 text-xs rounded border border-input-light dark:border-input-dark hover:bg-hover-light dark:hover:bg-hover-dark disabled:opacity-50 flex items-center gap-1"
          >
            <span className="material-icons-round text-sm">
              {rebuilding ? 'hourglass_empty' : 'refresh'}
            </span>
            {rebuilding ? 'Scanning…' : 'Rebuild'}
          </button>
        </div>
      </div>
    </SettingRow>
  );
};
