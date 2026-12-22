import React from 'react';
import type { GitConfig } from '../../../shared/git';
import type { GitState } from './use-git';

type Toggle = 'autoCommitOnDownload' | 'autoPushAfterCommit' | 'autoPullBeforeUpload';

const OPTIONS: ReadonlyArray<{ key: Toggle; label: string; description: string }> = [
  {
    key: 'autoCommitOnDownload',
    label: 'Auto-commit on download',
    description: 'Commit after syncing from server',
  },
  {
    key: 'autoPushAfterCommit',
    label: 'Auto-push after commit',
    description: 'Push to remote after each auto-commit',
  },
  {
    key: 'autoPullBeforeUpload',
    label: 'Auto-pull before upload',
    description: 'Pull latest before uploading to server',
  },
];

const MESSAGE_TOKENS = ['{server}', '{timestamp}', '{date}', '{count}', '{type}'];

/** Settings for the git commands that run by themselves after a sync. */
export const GitAutomationOptions: React.FC<{ git: GitState; config: GitConfig }> = ({
  git,
  config,
}) => (
  <>
    <label
      className="flex items-center justify-between cursor-pointer pt-2 border-t border-theme-border"
      data-tutorial="git-enable-toggle"
    >
      <span className="text-sm text-theme-text">Enable Git automation</span>
      <input
        type="checkbox"
        checked={config.enabled}
        onChange={(e) => git.editConfig({ enabled: e.target.checked })}
        className="w-4 h-4 accent-cyan-500"
      />
    </label>

    {config.enabled && (
      <div
        className="space-y-2 pl-2 border-l-2 border-cyan-200 dark:border-cyan-800"
        data-tutorial="git-auto-options"
      >
        {OPTIONS.map(({ key, label, description }) => (
          <label key={key} className="flex items-center justify-between cursor-pointer">
            <div>
              <span className="text-sm text-theme-muted">{label}</span>
              <p className="text-xs text-slate-400">{description}</p>
            </div>
            <input
              type="checkbox"
              checked={config[key]}
              onChange={(e) => git.editConfig({ [key]: e.target.checked })}
              className="w-4 h-4 accent-cyan-500"
            />
          </label>
        ))}
        <div className="pt-2">
          <label className="block text-sm text-theme-muted mb-1">Commit message template</label>
          <input
            type="text"
            value={config.commitMessageTemplate}
            onChange={(e) => git.editConfig({ commitMessageTemplate: e.target.value })}
            placeholder="[graal-sync] {server} - {timestamp}"
            className="w-full px-3 py-1.5 text-sm rounded border border-input-light dark:border-input-dark bg-surface-light dark:bg-surface-dark text-theme-text focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
          />
          <p className="text-xs text-slate-400 mt-1">
            Tokens:{' '}
            {MESSAGE_TOKENS.map((token) => (
              <React.Fragment key={token}>
                <code className="text-cyan-500">{token}</code>{' '}
              </React.Fragment>
            ))}
          </p>
        </div>
      </div>
    )}

    {git.hasUnsavedConfig && (
      <div className="flex justify-end pt-2 border-t border-theme-border">
        <button
          onClick={() => void git.saveConfig()}
          className="px-3 py-1.5 text-sm font-medium rounded bg-cyan-500 hover:bg-cyan-600 text-white"
        >
          Save
        </button>
      </div>
    )}
  </>
);
