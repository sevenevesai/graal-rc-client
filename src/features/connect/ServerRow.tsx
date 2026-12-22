import type { ServerInfo } from '../../../shared/server';
import { Spinner } from './Spinner';

interface ServerRowProps {
  readonly server: ServerInfo;
  readonly isSelected: boolean;
  readonly isConnecting: boolean;
  readonly onSelect: () => void;
  readonly onConnect: () => void;
}

interface CategoryBadge {
  readonly label: string;
  readonly className: string;
}

const CLASSIC: CategoryBadge = {
  label: 'Classic',
  className: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};
const CATEGORY_BADGES: Readonly<Record<string, CategoryBadge>> = {
  PLAYERWORLD: CLASSIC,
  GOLD: { label: 'Gold', className: 'bg-warning/20 text-warning border-warning/30' },
  HOSTED: { label: 'Hosted', className: 'bg-info/20 text-info border-info/30' },
  UNDER_CONSTRUCTION: {
    label: 'Beta',
    className: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  },
  '3D': { label: '3D', className: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
};

export function ServerRow({
  server,
  isSelected,
  isConnecting,
  onSelect,
  onConnect,
}: ServerRowProps) {
  const badge = CATEGORY_BADGES[server.category] ?? CLASSIC;
  const rowState = isSelected
    ? 'bg-primary/10 border-l-primary'
    : 'hover:bg-slate-700/30 border-l-transparent';

  return (
    <div
      onClick={onSelect}
      onDoubleClick={onConnect}
      className={`grid grid-cols-[1fr_100px_100px] gap-4 px-4 py-3 cursor-pointer transition-all border-l-2 border-b border-b-slate-700/30 last:border-b-0 ${rowState} ${
        isConnecting ? 'opacity-70 pointer-events-none' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-medium ${isSelected ? 'text-primary' : 'text-white'}`}>
            {server.name}
          </span>
          {isConnecting && <Spinner />}
        </div>
        <p className="text-sm text-slate-500 truncate mt-0.5">
          {server.description || 'No description'}
        </p>
      </div>
      <div className="flex items-center justify-center">
        <span
          className={`font-mono text-sm ${server.playercount > 0 ? 'text-primary' : 'text-slate-600'}`}
        >
          {server.playercount}
        </span>
      </div>
      <div className="flex items-center justify-center">
        <span className={`px-2 py-0.5 text-xs rounded border ${badge.className}`}>
          {badge.label}
        </span>
      </div>
    </div>
  );
}
