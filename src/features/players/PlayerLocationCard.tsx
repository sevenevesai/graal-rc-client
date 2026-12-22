import type { RefObject } from 'react';
import { invoke } from '../../lib/ipc';
import { isRcConnection } from './player-list';
import type { Player } from './player-types';

/** The warp form as typed. */
export interface WarpTarget {
  level: string;
  x: string;
  y: string;
}

const DEFAULT_COORDINATE = 30;

export const EMPTY_WARP_TARGET: WarpTarget = {
  level: '',
  x: String(DEFAULT_COORDINATE),
  y: String(DEFAULT_COORDINATE),
};

interface PlayerLocationCardProps {
  player: Player;
  levelInputRef: RefObject<HTMLInputElement>;
  warpTarget: WarpTarget;
  onWarpTargetChange: (target: WarpTarget) => void;
}

const INPUT_CLASS =
  'py-2 bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded-lg text-sm text-theme-text focus:outline-none focus:ring-2 focus:ring-info';

function toCoordinate(text: string): number {
  const value = parseInt(text, 10);
  return Number.isNaN(value) ? DEFAULT_COORDINATE : value;
}

/** Where the player is, with a form to warp them elsewhere. RC clients are not in any level. */
export function PlayerLocationCard({
  player,
  levelInputRef,
  warpTarget,
  onWarpTargetChange,
}: PlayerLocationCardProps) {
  const isRc = isRcConnection(player.level);

  const warp = async () => {
    const result = await invoke('warp-player', {
      playerId: player.id,
      level: warpTarget.level,
      x: toCoordinate(warpTarget.x),
      y: toCoordinate(warpTarget.y),
    });
    if (result.success) onWarpTargetChange({ ...warpTarget, level: '' });
    else console.error('Failed to warp the player:', result.error);
  };

  return (
    <div className="bg-surface-light dark:bg-surface-dark rounded-xl p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-theme-text flex items-center gap-2">
            <span className="material-icons-round text-info">location_on</span>
            Current Location
          </h3>
          <p className="text-lg font-medium text-gray-900 dark:text-slate-100 mt-1">
            {isRc ? 'Remote Control' : player.level || 'Unknown'}
          </p>
        </div>
        {player.level !== 'Offline' && (
          <div className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Online
          </div>
        )}
      </div>

      {!isRc && (
        <div className="pt-4 mt-4 border-t border-theme-border">
          <label className="text-xs font-medium text-theme-muted mb-2 block">
            Warp to Location
          </label>
          <div className="flex gap-2">
            <input
              ref={levelInputRef}
              type="text"
              placeholder="Level name (e.g., onlinestartlocal.nw)"
              value={warpTarget.level}
              onChange={(e) => onWarpTargetChange({ ...warpTarget, level: e.target.value })}
              className={`flex-1 px-3 placeholder-gray-400 ${INPUT_CLASS}`}
            />
            <div className="flex items-center gap-1">
              <input
                type="number"
                placeholder="X"
                value={warpTarget.x}
                onChange={(e) => onWarpTargetChange({ ...warpTarget, x: e.target.value })}
                className={`w-16 px-2 text-center ${INPUT_CLASS}`}
              />
              <span className="text-gray-400 text-xs">,</span>
              <input
                type="number"
                placeholder="Y"
                value={warpTarget.y}
                onChange={(e) => onWarpTargetChange({ ...warpTarget, y: e.target.value })}
                className={`w-16 px-2 text-center ${INPUT_CLASS}`}
              />
            </div>
            <button
              onClick={() => void warp()}
              disabled={!warpTarget.level}
              className="px-4 py-2 bg-info text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <span className="material-icons-round text-lg">my_location</span>
              Warp
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
