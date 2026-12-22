import React from 'react';
import type { GitInfo } from '../../../shared/git';

const ICON_STYLE = { fontSize: '14px' };

interface FactProps {
  icon: string;
  className?: string;
  title?: string;
  children: React.ReactNode;
}

const Fact: React.FC<FactProps> = ({ icon, className = '', title, children }) => (
  <span className={`flex items-center gap-1 ${className}`} title={title}>
    <span className="material-icons-round" style={ICON_STYLE}>
      {icon}
    </span>
    {children}
  </span>
);

/** Branch, remote, pending changes and last commit in one line. */
export const GitRepoInfo: React.FC<{ info: GitInfo; onEditRemote: () => void }> = ({
  info,
  onEditRemote,
}) => (
  <div
    className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pb-2 border-b border-theme-border"
    data-tutorial="git-repo-info"
  >
    <Fact icon="account_tree">
      <span className="font-mono font-medium text-theme-text">{info.branch || 'detached'}</span>
    </Fact>
    {info.remote ? (
      <Fact icon="cloud" className="truncate max-w-xs group" title={info.remote}>
        <span className="font-mono truncate">
          {info.remote.replace(/^https?:\/\//, '').replace(/\.git$/, '')}
        </span>
        <button
          onClick={onEditRemote}
          className="material-icons-round opacity-0 group-hover:opacity-100 hover:text-cyan-500 transition-opacity cursor-pointer"
          style={{ fontSize: '13px' }}
          title="Edit remote"
        >
          edit
        </button>
      </Fact>
    ) : (
      <button
        onClick={onEditRemote}
        className="text-warning hover:text-warning cursor-pointer"
        data-tutorial="git-add-remote"
      >
        <Fact icon="cloud_off">No remote — click to add</Fact>
      </button>
    )}
    {info.dirty && (
      <Fact icon="edit" className="text-warning">
        {info.uncommitted} uncommitted
      </Fact>
    )}
    {info.ahead > 0 && (
      <Fact icon="arrow_upward" className="text-success">
        {info.ahead} ahead
      </Fact>
    )}
    {info.behind > 0 && (
      <Fact icon="arrow_downward" className="text-info">
        {info.behind} behind
      </Fact>
    )}
    {info.lastCommitHash && (
      <Fact icon="commit" title={info.lastCommitMessage ?? ''}>
        <span className="font-mono">{info.lastCommitHash}</span>
        <span className="truncate max-w-32">{info.lastCommitMessage}</span>
      </Fact>
    )}
  </div>
);
