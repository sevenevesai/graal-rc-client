import type { ServerInfo } from '../../../shared/server';
import { Spinner } from './Spinner';

interface SwitchServerRowProps {
  readonly server: ServerInfo;
  readonly isSelected: boolean;
  readonly isCurrent: boolean;
  readonly switchingTo: string | null;
  readonly onSelect: () => void;
  readonly onConnect: () => void;
}

function rowBackground(isSelected: boolean, isCurrent: boolean): string {
  if (isSelected) return 'bg-primary/15 border-l-primary';
  if (isCurrent) return 'bg-slate-800/50 border-l-slate-600';
  return 'hover:bg-slate-800/40 border-l-transparent';
}

export function SwitchServerRow({
  server,
  isSelected,
  isCurrent,
  switchingTo,
  onSelect,
  onConnect,
}: SwitchServerRowProps) {
  const isSwitching = switchingTo !== null;
  const isTarget = switchingTo === server.name;

  return (
    <div
      onClick={onSelect}
      onDoubleClick={onConnect}
      className={`grid grid-cols-[1fr_70px_36px] gap-3 items-center px-4 py-2.5 rounded-lg cursor-pointer transition-all mb-1 border-l-2 ${rowBackground(isSelected, isCurrent)} ${
        isSwitching && !isTarget ? 'opacity-50 pointer-events-none' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-medium truncate ${isSelected ? 'text-primary' : 'text-white'}`}>
            {server.name}
          </span>
          {isTarget && (
            <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-primary">
              <Spinner className="w-3 h-3" />
              switching…
            </span>
          )}
          {isCurrent && !isTarget && (
            <span className="text-[10px] uppercase tracking-wider bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">
              current
            </span>
          )}
        </div>
        {server.description && (
          <p className="text-xs text-slate-500 truncate mt-0.5">{server.description}</p>
        )}
      </div>
      <span
        className={`text-center font-mono text-xs ${server.playercount > 0 ? 'text-primary' : 'text-slate-600'}`}
      >
        {server.playercount}
      </span>
      {!isCurrent && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onConnect();
          }}
          disabled={isSwitching}
          title={`Connect to ${server.name}`}
          className="w-8 h-8 flex items-center justify-center rounded-md bg-primary hover:bg-primary-dark text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-icons-round text-base">arrow_forward</span>
        </button>
      )}
    </div>
  );
}
