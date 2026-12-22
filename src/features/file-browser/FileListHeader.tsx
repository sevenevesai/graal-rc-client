import { nextSortOrder, type SortColumn, type SortOrder } from './listing';
import { localPathTail } from './paths';
import { PANE_STYLES } from './pane-styles';
import type { BrowserContext } from './types';

interface PaneSwitchProps {
  context: BrowserContext;
  serverFolder: string;
  localFolder: string;
  onChange: (context: BrowserContext) => void;
}

/** Switches the list between the open server folder and the open local folder. */
export function PaneSwitch({ context, serverFolder, localFolder, onChange }: PaneSwitchProps) {
  const button = (pane: BrowserContext, icon: string, label: string, folder: string) => (
    <button
      className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
        context === pane ? PANE_STYLES[pane].tab : 'hover:bg-hover-light dark:hover:bg-hover-dark'
      }`}
      onClick={() => {
        if (folder) onChange(pane);
      }}
    >
      <span className="material-icons-round text-sm">{icon}</span>
      {label}
    </button>
  );

  return (
    <div className="flex items-center gap-2 px-3 py-1 bg-gray-50/50 dark:bg-slate-800/30 border-b border-theme-border text-xs text-theme-muted">
      {button('server', 'dns', `Server${serverFolder && `: /${serverFolder}`}`, serverFolder)}
      <span className="text-gray-300 dark:text-slate-600">|</span>
      {button(
        'local',
        'computer',
        `Local${localFolder && `: ${localPathTail(localFolder, 2)}`}`,
        localFolder,
      )}
    </div>
  );
}

interface ColumnHeaderProps {
  context: BrowserContext;
  sort: SortOrder;
  onSort: (order: SortOrder) => void;
}

export function ColumnHeader({ context, sort, onSort }: ColumnHeaderProps) {
  const column = (id: SortColumn, label: string, className: string) => (
    <button
      onClick={() => onSort(nextSortOrder(sort, id))}
      className={`flex items-center hover:text-gray-700 dark:hover:text-slate-200 transition-colors ${className}`}
    >
      {label}
      {sort.column === id && (
        <span className="material-icons-round text-sm ml-1">
          {sort.direction === 'asc' ? 'arrow_upward' : 'arrow_downward'}
        </span>
      )}
    </button>
  );

  return (
    <div className="flex items-center px-4 py-2 bg-surface-light dark:bg-surface-dark border-b border-theme-border text-xs font-bold text-theme-muted uppercase tracking-wider">
      {column('name', 'Name', 'flex-1 text-left')}
      {context === 'server' && (
        <>
          <div className="w-10 flex items-center justify-center" title="Preview">
            <span className="material-icons-round text-sm">visibility</span>
          </div>
          {column('permissions', 'Rights', 'w-20 justify-center')}
        </>
      )}
      {column('size', 'Size', 'w-24 justify-end')}
      {column('modTime', 'Modified', 'w-40 justify-end')}
    </div>
  );
}
