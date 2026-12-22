import type { ReactNode } from 'react';
import type { FavoriteCommand } from './favorites';

interface CommandRowProps {
  readonly command: string;
  readonly params?: string;
  readonly description: string;
  /** Where the command comes from; shown among the favorites, which mix sources. */
  readonly source?: FavoriteCommand['source'];
  readonly isFavorite: boolean;
  readonly isExpanded: boolean;
  readonly onToggleExpand: () => void;
  readonly onToggleFavorite: () => void;
  readonly actions?: ReactNode;
}

const SOURCE_COLORS: Readonly<Record<FavoriteCommand['source'], string>> = {
  rc: 'bg-info/15 text-info',
  npc: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
  custom: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
};

export function CommandRow({
  command,
  params,
  description,
  source,
  isFavorite,
  isExpanded,
  onToggleExpand,
  onToggleFavorite,
  actions,
}: CommandRowProps) {
  return (
    <div
      className={`group border rounded-lg transition-all ${
        isExpanded
          ? 'bg-inset-light dark:bg-inset-dark/50 border-primary/50'
          : 'bg-surface-light dark:bg-surface-dark/50 border-theme-border hover:border-gray-300 dark:hover:border-slate-600'
      }`}
    >
      <div className="flex items-center gap-3 px-3 py-2 cursor-pointer" onClick={onToggleExpand}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className={`shrink-0 w-6 h-6 flex items-center justify-center rounded transition-colors hover:text-warning ${
            isFavorite ? 'text-warning' : 'text-gray-300 dark:text-slate-600'
          }`}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <span className="material-icons-round text-lg">
            {isFavorite ? 'star' : 'star_border'}
          </span>
        </button>

        <code className="font-mono text-sm font-semibold text-primary shrink-0">{command}</code>
        {params && (
          <span className="text-xs text-gray-400 dark:text-slate-500 font-mono truncate">
            {params}
          </span>
        )}
        <div className="flex-1" />

        {actions && (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
        {source && (
          <span
            className={`shrink-0 px-1.5 py-0.5 text-[10px] font-medium rounded uppercase ${SOURCE_COLORS[source]}`}
          >
            {source}
          </span>
        )}
        <span
          className={`material-icons-round text-sm text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
        >
          expand_more
        </span>
      </div>

      {isExpanded && (
        <div className="px-3 pb-3 pt-1 border-t border-gray-100 dark:border-slate-700">
          <p className="text-sm text-theme-muted">{description}</p>
          {params && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-gray-400 dark:text-slate-500">Usage:</span>
              <code className="text-xs font-mono bg-background-light dark:bg-background-dark px-2 py-1 rounded text-theme-text">
                {command} {params}
              </code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
