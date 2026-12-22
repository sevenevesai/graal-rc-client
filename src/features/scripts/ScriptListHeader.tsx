import type { KeyboardEvent, ReactNode, RefObject } from 'react';

export interface ScriptListLabels {
  title: string;
  singular: string;
  /** Plural as it reads inside a sentence. */
  plural: string;
}

interface ScriptListHeaderProps {
  labels: ScriptListLabels;
  icon: string;
  color: string;
  isLoading: boolean;
  visibleCount: number;
  searchInputRef: RefObject<HTMLInputElement>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearchKeyDown: (e: KeyboardEvent) => void;
  /** Extra filter controls beside the search box. */
  filterControls?: ReactNode;
  onCreate: () => void;
  onRefresh: () => void;
}

export function ScriptListHeader({
  labels,
  icon,
  color,
  isLoading,
  visibleCount,
  searchInputRef,
  searchQuery,
  onSearchChange,
  onSearchKeyDown,
  filterControls,
  onCreate,
  onRefresh,
}: ScriptListHeaderProps) {
  return (
    <div className="px-4 py-3 bg-surface-light dark:bg-surface-dark border-b border-theme-border">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className={`material-icons-round ${color} text-2xl`}>{icon}</span>
          <div>
            <h2 className="text-lg font-bold text-theme-text">{labels.title}</h2>
            <p className="text-xs text-gray-500 dark:text-slate-500">
              {isLoading ? 'Loading...' : `${visibleCount} ${labels.plural}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onCreate}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
            title={`Create New ${labels.singular}`}
          >
            <span className="material-icons-round text-sm">add</span>
            New
          </button>
          <button
            onClick={onRefresh}
            className="p-2 rounded-lg hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted transition-colors"
            title="Refresh List"
          >
            <span className={`material-icons-round ${isLoading ? 'animate-spin' : ''}`}>
              refresh
            </span>
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 text-lg">
            search
          </span>
          <input
            ref={searchInputRef}
            type="text"
            placeholder={`Search ${labels.plural}...`}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={onSearchKeyDown}
            className="w-full pl-10 pr-4 py-2 bg-surface-light dark:bg-surface-dark border border-input-light dark:border-input-dark rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"
            >
              <span className="material-icons-round text-lg">close</span>
            </button>
          )}
        </div>
        {filterControls}
      </div>
    </div>
  );
}
