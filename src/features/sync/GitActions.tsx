import React, { useState } from 'react';
import type { GitInfo } from '../../../shared/git';
import { invoke } from '../../lib/ipc';
import { TextFileDialog } from './TextFileDialog';
import type { GitState } from './use-git';

const ICON_BUTTON_CLASS =
  'p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-hover-light dark:hover:bg-hover-dark rounded disabled:opacity-40';

/** Buttons for one-off git commands. */
export const GitActions: React.FC<{ git: GitState; info: GitInfo }> = ({ git, info }) => {
  const [gitignore, setGitignore] = useState<string | null>(null);

  const openGitignore = async () => {
    const result = await invoke('git-read-gitignore');
    if (result.success) setGitignore(result.content);
    else console.error('[Git] Could not open .gitignore:', result.error);
  };

  const remoteTitle = (action: string) =>
    info.remote ? `${action} remote` : 'No remote configured';

  return (
    <div className="flex items-center gap-2" data-tutorial="git-actions">
      <ActionButton
        icon="commit"
        label="Commit"
        busyLabel="Committing..."
        title={info.dirty ? `Commit ${info.uncommitted} changes` : 'Nothing to commit'}
        isRunning={git.running === 'commit'}
        disabled={git.running !== null || !info.dirty}
        onClick={() => void git.act('commit')}
      />
      <ActionButton
        icon="arrow_downward"
        label="Pull"
        busyLabel="Pulling..."
        title={remoteTitle('Pull from')}
        isRunning={git.running === 'pull'}
        disabled={git.running !== null || !info.remote}
        onClick={() => void git.act('pull')}
      />
      <ActionButton
        icon="arrow_upward"
        label="Push"
        busyLabel="Pushing..."
        title={remoteTitle('Push to')}
        isRunning={git.running === 'push'}
        disabled={git.running !== null || !info.remote}
        onClick={() => void git.act('push')}
      />
      <button
        onClick={() => void openGitignore()}
        className={`ml-auto ${ICON_BUTTON_CLASS}`}
        title="Edit .gitignore"
      >
        <span className="material-icons-round" style={{ fontSize: '14px' }}>
          edit_note
        </span>
      </button>
      <button
        onClick={() => void git.reloadInfo()}
        disabled={git.running !== null}
        className={ICON_BUTTON_CLASS}
        title="Refresh git status"
      >
        <span className="material-icons-round" style={{ fontSize: '14px' }}>
          refresh
        </span>
      </button>

      {gitignore !== null && (
        <TextFileDialog
          fileName=".gitignore"
          language="ignore"
          accent="cyan"
          initialContent={gitignore}
          onSave={async (content) => {
            const result = await invoke('git-save-gitignore', { content });
            return result.success ? null : result.error;
          }}
          onClose={() => setGitignore(null)}
        />
      )}
    </div>
  );
};

interface ActionButtonProps {
  icon: string;
  label: string;
  busyLabel: string;
  title: string;
  isRunning: boolean;
  disabled: boolean;
  onClick: () => void;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  label,
  busyLabel,
  title,
  isRunning,
  disabled,
  onClick,
}) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-input-light dark:border-input-dark hover:bg-hover-light dark:hover:bg-hover-dark text-theme-text disabled:opacity-40 disabled:cursor-not-allowed"
  >
    <span className="material-icons-round" style={{ fontSize: '14px' }}>
      {isRunning ? 'sync' : icon}
    </span>
    {isRunning ? busyLabel : label}
  </button>
);
