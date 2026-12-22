import { useEffect } from 'react';
import { invoke } from '../../lib/ipc';
import { useRemoteData } from '../../lib/use-remote-data';
import type { Player } from './player-types';

const POLL_INTERVAL_MS = 10_000;
const NO_PLAYERS: readonly Player[] = [];

interface PlayersOptions {
  /** Shown with the player count in the tray tooltip. */
  serverName?: string;
  onCountChange?: (count: number) => void;
}

/** Players on the server, polled while the panel is open. */
export function usePlayers({ serverName, onCountChange }: PlayersOptions) {
  const { data, isLoading, error, load } = useRemoteData(fetchPlayers, {
    onLoaded: (players) => {
      onCountChange?.(players.length);
      if (serverName) {
        void invoke('update-tray-tooltip', { serverName, playerCount: players.length });
      }
    },
  });

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load]);

  return { players: data ?? NO_PLAYERS, isLoading, error, refresh: load };
}

async function fetchPlayers(): Promise<Player[]> {
  const result = await invoke('get-players');
  if (!result.success) throw new Error(result.error);
  return result.players;
}
