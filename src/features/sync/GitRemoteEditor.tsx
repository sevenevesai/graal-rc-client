import React, { useState } from 'react';
import { normalizeGitUrl } from './git-url';

interface GitRemoteEditorProps {
  /** The current remote, or null when there is none yet. */
  remote: string | null;
  isSaving: boolean;
  autoFocus: boolean;
  onSave: (url: string) => Promise<void>;
  onRemove: () => Promise<void>;
  onCancel: () => void;
}

export const GitRemoteEditor: React.FC<GitRemoteEditorProps> = ({
  remote,
  isSaving,
  autoFocus,
  onSave,
  onRemove,
  onCancel,
}) => {
  const [input, setInput] = useState(remote ?? '');
  const [isInvalid, setIsInvalid] = useState(false);

  const save = () => {
    if (!input.trim()) return;
    const url = normalizeGitUrl(input);
    setIsInvalid(url === null);
    if (url !== null) void onSave(url);
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setIsInvalid(false);
          }}
          placeholder="Remote URL (e.g. github.com/user/repo)"
          className={`flex-1 px-3 py-1.5 text-sm font-mono rounded border bg-surface-light dark:bg-surface-dark text-theme-text placeholder:text-slate-300 dark:placeholder:text-slate-600 placeholder:font-sans focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 ${isInvalid ? 'border-danger/50' : 'border-input-light dark:border-input-dark'}`}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          autoFocus={autoFocus}
        />
        <button
          onClick={save}
          disabled={!input.trim() || isSaving}
          className="px-3 py-1.5 text-sm font-medium rounded bg-cyan-500 hover:bg-cyan-600 text-white disabled:opacity-50 whitespace-nowrap"
        >
          {isSaving ? 'Saving...' : remote ? 'Update' : 'Add'}
        </button>
        {remote && (
          <>
            <button
              onClick={() => void onRemove()}
              disabled={isSaving}
              className="px-3 py-1.5 text-sm font-medium rounded border border-danger/40 text-danger hover:bg-danger/10 disabled:opacity-50 whitespace-nowrap"
              title="Remove remote"
            >
              Remove
            </button>
            <button
              onClick={onCancel}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded"
              title="Cancel"
            >
              <span className="material-icons-round" style={{ fontSize: '16px' }}>
                close
              </span>
            </button>
          </>
        )}
      </div>
      {isInvalid && (
        <p className="text-xs text-danger flex items-center gap-1">
          <span className="material-icons-round" style={{ fontSize: '14px' }}>
            error
          </span>
          Enter a valid git URL (e.g. github.com/user/repo)
        </p>
      )}
    </div>
  );
};
