import { useState } from 'react';
import type { PlayerCachedData, PlayerTabState } from '../features/players/PlayerDetailPanel';
import type { Player, PlayerOpenOptions } from '../features/players/PlayersPanel';
import { invoke } from '../lib/ipc';
import { useStableCallback } from '../lib/use-stable-callback';

const isAccount = (account: string) => (player: Player) =>
  player.account.toLowerCase() === account.toLowerCase();

/** An entry for someone who is not online. Negative, since the server never uses such ids. */
function offlinePlayer(account: string): Player {
  return { id: -Date.now(), account, nickname: account, level: '' };
}

/** Player profiles open as tabs, one per account. */
export function usePlayerTabs() {
  const [open, setOpen] = useState<readonly Player[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  /** What to show first in the profile that was just opened. */
  const [openOptions, setOpenOptions] = useState<PlayerOpenOptions | null>(null);
  const [cache, setCache] = useState<Readonly<Record<string, PlayerCachedData>>>({});
  const [viewStates, setViewStates] = useState<Readonly<Record<string, PlayerTabState>>>({});

  return {
    open,
    selected: open.find(({ account }) => account === selectedAccount) ?? null,
    openOptions,
    cache,
    viewStates,

    /** A reopened player replaces the old entry: their id changes with every login. */
    show: useStableCallback((player: Player, options?: PlayerOpenOptions) => {
      setOpen((prev) =>
        prev.some(({ account }) => account === player.account)
          ? prev.map((entry) => (entry.account === player.account ? player : entry))
          : [...prev, player],
      );
      setSelectedAccount(player.account);
      if (options) setOpenOptions(options);
    }),
    /** Find someone by account: among the open tabs, then online, else as an offline player. */
    find: useStableCallback(async (account: string): Promise<Player> => {
      const alreadyOpen = open.find(isAccount(account));
      if (alreadyOpen) return alreadyOpen;
      const online = await invoke('get-players');
      if (!online.success) console.error('Could not list online players:', online.error);
      return (online.success && online.players.find(isAccount(account))) || offlinePlayer(account);
    }),
    /** Show an open player's tab, or the player list when null. */
    select: useStableCallback((account: string | null) => setSelectedAccount(account)),
    close: useStableCallback((account: string) => {
      setOpen((prev) => prev.filter((player) => player.account !== account));
      setSelectedAccount((prev) => (prev === account ? null : prev));
    }),
    closeAll: useStableCallback(() => {
      setOpen([]);
      setSelectedAccount(null);
    }),
    consumeOpenOptions: useStableCallback(() => setOpenOptions(null)),
    updateCache: useStableCallback((account: string, data: Partial<PlayerCachedData>) =>
      setCache((prev) => ({ ...prev, [account]: { ...prev[account], ...data } })),
    ),
    setViewState: useStableCallback((account: string, state: PlayerTabState) =>
      setViewStates((prev) => ({ ...prev, [account]: state })),
    ),
    reset: useStableCallback(() => {
      setOpen([]);
      setSelectedAccount(null);
      setCache({});
      setViewStates({});
    }),
  };
}
