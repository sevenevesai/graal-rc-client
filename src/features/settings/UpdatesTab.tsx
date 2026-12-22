import React, { useEffect, useState } from 'react';
import { invoke } from '../../lib/ipc';
import { RELEASES_URL } from '../../lib/project-links';
import type { AppSettings, UpdateSetting } from './app-settings';
import { SECONDARY_BUTTON_CLASS, SettingRow, Toggle } from './SettingsControls';

interface CheckResult {
  available: boolean;
  version?: string;
}

export const UpdatesTab: React.FC<{
  settings: AppSettings;
  onUpdate: UpdateSetting;
}> = ({ settings, onUpdate }) => {
  const [currentVersion, setCurrentVersion] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);

  useEffect(() => {
    invoke('get-app-version')
      .then(setCurrentVersion)
      .catch((e) => console.error('Failed to read app version:', e));
  }, []);

  const checkNow = async () => {
    setChecking(true);
    setCheckResult(null);
    try {
      const result = await invoke('updater-check');
      if (result.success) setCheckResult({ available: result.available, version: result.version });
    } catch (e) {
      console.error('Failed to check for updates:', e);
    }
    setChecking(false);
  };

  const checkSummary = !checkResult
    ? 'Check if a new version is available'
    : checkResult.available
      ? `Version ${checkResult.version} is available!`
      : 'You are running the latest version';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between p-4 bg-inset-light dark:bg-inset-dark/50 rounded-lg">
        <div>
          <div className="text-sm font-medium text-theme-text">Current Version</div>
          <div className="text-xs text-theme-muted mt-0.5">Graal RC App</div>
        </div>
        <div className="text-lg font-semibold text-primary">v{currentVersion || '...'}</div>
      </div>

      <SettingRow
        label="Check on Startup"
        description="Automatically check for updates when the app starts"
      >
        <Toggle
          checked={settings.checkUpdatesOnStart}
          onChange={(checked) => onUpdate('checkUpdatesOnStart', checked)}
        />
      </SettingRow>

      <SettingRow
        label="Auto-download Updates"
        description="Download updates automatically when available"
      >
        <Toggle
          checked={settings.autoDownloadUpdates}
          onChange={(checked) => onUpdate('autoDownloadUpdates', checked)}
        />
      </SettingRow>

      <div className="border-t border-theme-border pt-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium text-theme-text">Check for Updates</div>
            <div className="text-xs text-theme-muted mt-0.5">{checkSummary}</div>
          </div>
          <button
            onClick={checkNow}
            disabled={checking}
            className={`px-4 py-2 text-sm flex items-center gap-1.5 disabled:opacity-50 ${SECONDARY_BUTTON_CLASS}`}
          >
            <span className={`material-icons-round text-sm ${checking ? 'animate-spin' : ''}`}>
              refresh
            </span>
            {checking ? 'Checking...' : 'Check Now'}
          </button>
        </div>
      </div>

      <div className="border-t border-theme-border pt-5">
        <button
          onClick={() => invoke('open-external', RELEASES_URL)}
          className="w-full px-4 py-3 text-sm bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-lg text-primary transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-icons-round text-sm">description</span>
          View All Release Notes
        </button>
      </div>
    </div>
  );
};
