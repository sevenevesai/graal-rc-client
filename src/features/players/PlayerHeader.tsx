import { isNpcServer, isRcConnection } from './player-list';
import type { Player } from './player-types';

interface PlayerHeaderProps {
  player: Player;
  onDisconnect: () => void;
}

export function PlayerHeader({ player, onDisconnect }: PlayerHeaderProps) {
  const isServer = isNpcServer(player);
  const isStaff = !isServer && isRcConnection(player.level);

  return (
    <div className="px-6 py-4 border-b border-theme-border bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-900">
      <div className="flex items-center gap-4">
        {(isServer || isStaff) && (
          <div
            className={`w-12 h-12 rounded-full bg-gradient-to-br flex items-center justify-center text-white shadow-lg ${
              isServer ? 'from-purple-500 to-purple-700' : 'from-amber-500 to-orange-600'
            }`}
          >
            <span className="material-icons-round text-2xl">
              {isServer ? 'smart_toy' : 'admin_panel_settings'}
            </span>
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-theme-text">
              {player.nickname || player.account}
            </h2>
            {isServer && (
              <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 text-xs font-semibold rounded-full">
                System
              </span>
            )}
            {isStaff && (
              <span className="px-2 py-0.5 bg-warning/15 text-warning text-xs font-semibold rounded-full">
                Staff
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-theme-muted mt-1">
            <span>ID: {player.id}</span>
            <span>•</span>
            <span>{player.account}</span>
          </div>
        </div>
        {!isServer && (
          <button
            onClick={onDisconnect}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-danger/40 text-danger text-sm font-medium hover:bg-danger/10 transition-colors"
          >
            <span className="material-icons-round text-lg">logout</span>
            Disconnect
          </button>
        )}
      </div>
    </div>
  );
}
