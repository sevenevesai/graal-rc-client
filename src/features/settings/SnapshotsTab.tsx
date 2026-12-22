import React from 'react';
import { invoke } from '../../lib/ipc';
import type { AppSettings, UpdateSetting } from './app-settings';
import { Toggle } from './SettingsControls';

const SNAPSHOT_AREAS: readonly {
  key:
    | 'autoBackupServerOptions'
    | 'autoBackupServerFlags'
    | 'autoBackupFolderConfig'
    | 'autoBackupPlayerProps';
  icon: string;
  label: string;
}[] = [
  { key: 'autoBackupServerOptions', icon: 'settings_applications', label: 'Server Options' },
  { key: 'autoBackupServerFlags', icon: 'flag', label: 'Server Flags' },
  { key: 'autoBackupFolderConfig', icon: 'folder_special', label: 'Folder Config' },
  { key: 'autoBackupPlayerProps', icon: 'person', label: 'Player Properties' },
];

export const SnapshotsTab: React.FC<{
  settings: AppSettings;
  onUpdate: UpdateSetting;
}> = ({ settings, onUpdate }) => (
  <div className="space-y-5">
    <div>
      <div className="text-sm font-medium text-theme-text">Automatic Snapshots</div>
      <div className="text-xs text-theme-muted mt-1">
        Saves a local backup on first read and before every edit. Disable per area below if you
        don't want it.
      </div>
    </div>

    <div
      className="rounded-lg border border-theme-border divide-y divide-gray-200 dark:divide-slate-700"
      data-tutorial="snapshots-toggles"
    >
      {SNAPSHOT_AREAS.map(({ key, icon, label }) => (
        <div key={key} className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-icons-round text-lg text-theme-muted">{icon}</span>
            <div className="text-sm text-theme-text truncate">{label}</div>
          </div>
          <Toggle checked={settings[key]} onChange={(checked) => onUpdate(key, checked)} />
        </div>
      ))}
    </div>

    <button
      onClick={() => invoke('backup-open-snapshot-folder')}
      className="flex items-center gap-1.5 px-3 py-2 text-sm text-theme-text bg-inset-light dark:bg-inset-dark hover:bg-hover-light dark:hover:bg-hover-dark rounded-lg transition-colors"
      data-tutorial="snapshots-open-folder"
    >
      <span className="material-icons-round text-lg">folder_open</span>
      Open backups folder
    </button>
  </div>
);
