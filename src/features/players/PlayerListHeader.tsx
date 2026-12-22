import type { PlayerSort, SortColumn } from './player-list';
import type { PlayerListDensity } from './PlayerRow';

interface PlayerListHeaderProps {
  density: PlayerListDensity;
  sort: PlayerSort;
  onSortChange: (sort: PlayerSort) => void;
}

const COLUMNS: readonly { column: SortColumn; label: string }[] = [
  { column: 'name', label: 'Player Name' },
  { column: 'account', label: 'Account' },
  { column: 'location', label: 'Location' },
];

/** Column titles. A click sorts by the column, a second click reverses the order. */
export function PlayerListHeader({ density, sort, onSortChange }: PlayerListHeaderProps) {
  return (
    <div
      className={`border-b border-theme-border bg-surface-light dark:bg-surface-dark/50 grid grid-cols-[2fr_1.5fr_2fr_auto] text-xs font-semibold text-gray-500 dark:text-slate-500 uppercase tracking-wider ${
        density === 'compact' ? 'px-3 py-1 gap-2' : 'px-4 py-2 gap-4'
      }`}
    >
      {COLUMNS.map(({ column, label }) => {
        const isActive = sort.column === column;
        return (
          <button
            key={column}
            onClick={() => onSortChange({ column, isDescending: isActive && !sort.isDescending })}
            className="flex items-center gap-1 hover:text-gray-700 dark:hover:text-slate-300 transition-colors group"
          >
            {label}
            <span
              className={`material-icons-round text-xs transition-transform ${
                isActive
                  ? 'text-primary'
                  : 'text-gray-300 dark:text-slate-600 group-hover:text-gray-400'
              } ${isActive && sort.isDescending ? 'rotate-180' : ''}`}
            >
              arrow_upward
            </span>
          </button>
        );
      })}
      <div className="w-20 text-center">Actions</div>
    </div>
  );
}
