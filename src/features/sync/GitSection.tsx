import React, { useState } from 'react';
import { GitActions } from './GitActions';
import { GitAutomationOptions } from './GitAutomationOptions';
import { GitRemoteEditor } from './GitRemoteEditor';
import { GitRepoInfo } from './GitRepoInfo';
import { ActiveBadge } from './SyncSection';
import { useGit, type GitState } from './use-git';

/** Version control for the workspace. Collapsed until the user opens it. */
export const GitSection: React.FC = () => {
  const git = useGit();
  const [isOpen, setIsOpen] = useState(false);
  const { info, config } = git;

  return (
    <div
      className="border border-theme-border rounded-lg overflow-hidden"
      data-tutorial="git-section"
    >
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) void (config ? git.reloadInfo() : git.reload());
        }}
        className="w-full bg-surface-light dark:bg-surface-dark px-4 py-3 flex items-center justify-between hover:bg-hover-light dark:hover:bg-hover-dark transition-colors"
        data-tutorial="git-header"
      >
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-lg text-cyan-500">commit</span>
          <h2 className="font-medium text-theme-text">Git Integration</h2>
          {info?.isRepo && (
            <span className="px-2 py-0.5 text-xs bg-inset-light dark:bg-inset-dark text-theme-muted rounded font-mono">
              {info.branch || 'no branch'}
            </span>
          )}
          {config?.enabled && info?.isRepo && <ActiveBadge />}
        </div>
        <span className="material-icons-round text-slate-400 text-sm">
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 space-y-3">
          {info?.isRepo === false && <InitPrompt git={git} />}
          {info?.isRepo && <Repository git={git} info={info} />}
          {git.error && <p className="text-xs text-danger">{git.error}</p>}
        </div>
      )}
    </div>
  );
};

const InitPrompt: React.FC<{ git: GitState }> = ({ git }) => (
  <div className="text-center py-4 space-y-3">
    <div className="flex items-center justify-center gap-2 text-slate-400">
      <span className="material-icons-round text-2xl">folder_off</span>
    </div>
    <p className="text-sm text-slate-500">Not a git repository</p>
    <p className="text-xs text-slate-400">
      Initialize git to enable auto-commit, pull, and push for synced scripts.
    </p>
    <button
      onClick={() => void git.act('init')}
      disabled={git.running !== null}
      className="px-4 py-2 text-sm font-medium rounded-lg bg-cyan-500 hover:bg-cyan-600 text-white disabled:opacity-50"
      data-tutorial="git-init-button"
    >
      {git.running === 'init' ? 'Initializing...' : 'Initialize Git Repository'}
    </button>
  </div>
);

const Repository: React.FC<{ git: GitState; info: NonNullable<GitState['info']> }> = ({
  git,
  info,
}) => {
  const [isEditingRemote, setIsEditingRemote] = useState(false);
  return (
    <>
      <GitRepoInfo info={info} onEditRemote={() => setIsEditingRemote(true)} />
      {(isEditingRemote || !info.remote) && (
        <GitRemoteEditor
          // Starts over with the new address after the remote changed.
          key={info.remote}
          remote={info.remote}
          isSaving={git.running === 'setRemote' || git.running === 'removeRemote'}
          autoFocus={isEditingRemote}
          onSave={async (url) => {
            if (await git.setRemote(url)) setIsEditingRemote(false);
          }}
          onRemove={async () => {
            if (await git.act('removeRemote')) setIsEditingRemote(false);
          }}
          onCancel={() => setIsEditingRemote(false)}
        />
      )}
      <GitActions git={git} info={info} />
      {git.config && <GitAutomationOptions git={git} config={git.config} />}
    </>
  );
};
