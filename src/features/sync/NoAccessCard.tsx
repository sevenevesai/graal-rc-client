import React, { useState } from 'react';
import { ScriptType, type NoAccessScript } from '../../../shared/sync';

const MAX_NAMES_SHOWN = 100;

interface NoAccessCardProps {
  scripts: NoAccessScript[];
  isFilterOn: boolean;
  isSyncing: boolean;
  onRecheck: () => void;
  onFilterChange: (isOn: boolean) => void;
}

/** Scripts that sync leaves out because the account cannot read them. */
export const NoAccessCard: React.FC<NoAccessCardProps> = ({
  scripts,
  isFilterOn,
  isSyncing,
  onRecheck,
  onFilterChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="p-3 bg-surface-light dark:bg-surface-dark rounded-lg text-sm space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={scripts.length === 0}
          className="flex items-center gap-1 text-warning disabled:text-slate-500"
        >
          <span className="material-icons-round text-sm">lock</span>
          <span>
            {scripts.length} script{scripts.length === 1 ? '' : 's'} skipped (no read rights)
          </span>
          {scripts.length > 0 && (
            <span className="material-icons-round text-xs">
              {isOpen ? 'expand_less' : 'expand_more'}
            </span>
          )}
        </button>
        <button
          onClick={onRecheck}
          disabled={isSyncing}
          className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-hover-light dark:hover:bg-hover-dark rounded disabled:opacity-50"
          title="Forget scripts the server denied and request them again. Scripts outside your folder rights stay skipped while the filter below is on."
        >
          Re-check
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Requesting these would post "No read rights" in RC chat for all staff.
      </p>
      {isOpen && (
        <div className="p-2 bg-black/5 dark:bg-white/5 rounded text-xs max-h-40 overflow-auto space-y-1">
          {Object.values(ScriptType).map((type) => (
            <TypeGroup
              key={type}
              type={type}
              scripts={scripts.filter((script) => script.type === type)}
            />
          ))}
        </div>
      )}
      <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
        <input
          type="checkbox"
          checked={isFilterOn}
          onChange={(e) => onFilterChange(e.target.checked)}
        />
        Skip scripts outside my folder rights before requesting them
      </label>
    </div>
  );
};

const TypeGroup: React.FC<{ type: ScriptType; scripts: NoAccessScript[] }> = ({
  type,
  scripts,
}) => {
  if (scripts.length === 0) return null;
  const hidden = scripts.length - MAX_NAMES_SHOWN;
  return (
    <div>
      <div className="font-medium text-theme-text">
        {type} ({scripts.length})
      </div>
      {scripts.slice(0, MAX_NAMES_SHOWN).map(({ name, source }) => (
        <div key={name} className="truncate pl-2 text-slate-500" title={`${type}/${name}`}>
          {name}
          {source === 'server' && ' (denied by server)'}
        </div>
      ))}
      {hidden > 0 && <div className="pl-2 text-slate-500">...and {hidden} more</div>}
    </div>
  );
};
