import type { PlayerListDensity } from './PlayerRow';

interface PlayersToolbarProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onlineCount: number;
  density: PlayerListDensity;
  onDensityChange: (density: PlayerListDensity) => void;
  isLoading: boolean;
  onRefresh: () => void;
}

const BUTTON_CLASS =
  'w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-theme-muted transition-colors border border-theme-border';

export function PlayersToolbar({
  searchTerm,
  onSearchChange,
  onlineCount,
  density,
  onDensityChange,
  isLoading,
  onRefresh,
}: PlayersToolbarProps) {
  const isCompact = density === 'compact';
  return (
    <div className="px-4 py-3 border-b border-theme-border flex items-center gap-4">
      <div className="relative flex-1 max-w-md">
        <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg">
          search
        </span>
        <input
          type="text"
          placeholder="Filter by Name, Account, or ID..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-slate-800 border border-theme-border rounded-lg text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
        />
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 dark:bg-slate-800 rounded-lg border border-theme-border">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-sm font-medium text-theme-text">{onlineCount} Online</span>
        </div>
        <button
          onClick={() => onDensityChange(isCompact ? 'comfy' : 'compact')}
          className={BUTTON_CLASS}
          title={isCompact ? 'Switch to comfortable view' : 'Switch to compact view'}
        >
          <span className="material-icons-round text-base leading-none">
            {isCompact ? 'view_agenda' : 'view_headline'}
          </span>
        </button>
        <button onClick={onRefresh} className={BUTTON_CLASS} title="Refresh">
          <span
            className={`material-icons-round text-base leading-none ${isLoading ? 'animate-spin' : ''}`}
          >
            refresh
          </span>
        </button>
      </div>
    </div>
  );
}
