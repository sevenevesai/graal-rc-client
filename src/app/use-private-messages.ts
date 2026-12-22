import { useEffect, useState } from 'react';
import type { PMMessage } from '../features/players/PlayerDetailPanel';
import type { Player } from '../features/players/PlayersPanel';
import { invoke, onEvent } from '../lib/ipc';
import { useStableCallback } from '../lib/use-stable-callback';
import { loadPmHistory, savePmHistory } from './pm-history';

/** A message that arrives in the open conversation stays marked as unread this long. */
const READ_AFTER_MS = 2000;

function without<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const copy = { ...record };
  delete copy[key];
  return copy;
}

/** Private message conversations, kept across servers and restarts, and unread counts. */
export function usePrivateMessages(openAccount: string | null) {
  const [conversations, setConversations] = useState(loadPmHistory);
  const [unread, setUnread] = useState<Readonly<Record<string, number>>>({});
  /** Last known nicknames, for senders who are offline by now. */
  const [nicknames, setNicknames] = useState<Readonly<Record<string, string>>>({});

  useEffect(() => savePmHistory(conversations), [conversations]);

  const append = (account: string, message: PMMessage) =>
    setConversations((prev) => ({ ...prev, [account]: [...(prev[account] ?? []), message] }));

  const markRead = useStableCallback((account: string) =>
    setUnread((prev) => (account in prev ? without(prev, account) : prev)),
  );

  const receive = useStableCallback((account: string, nickname: string, message: string) => {
    append(account, { from: 'them', message, timestamp: new Date() });
    setNicknames((prev) => ({ ...prev, [account]: nickname }));
    setUnread((prev) => ({ ...prev, [account]: (prev[account] ?? 0) + 1 }));
    if (account === openAccount) setTimeout(() => markRead(account), READ_AFTER_MS);
  });

  useEffect(() => {
    const unsubscribers = [
      onEvent('rc-private-message', ({ playerAccount, playerNickname, message }) =>
        receive(playerAccount, playerNickname, message),
      ),
      onEvent('mobile-pm-read', ({ account }) => markRead(account)),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [receive, markRead]);

  return {
    conversations,
    unread,
    nicknames,
    markRead,
    /** Rejects when the message was not sent, so the player panel keeps the text. */
    send: useStableCallback(async (player: Player, message: string): Promise<void> => {
      const result = await invoke('send-pm', { playerId: player.id, message });
      if (!result.success) throw new Error(result.error);
      append(player.account, { from: 'me', message, timestamp: new Date() });
    }),
    deleteMessage: useStableCallback((account: string, index: number) =>
      setConversations((prev) => ({
        ...prev,
        [account]: (prev[account] ?? []).filter((_, i) => i !== index),
      })),
    ),
    clearConversation: useStableCallback((account: string) =>
      setConversations((prev) => without(prev, account)),
    ),
    clearHistory: useStableCallback(() => setConversations({})),
    /** Forget what belongs to the current server. The conversations stay. */
    reset: useStableCallback(() => {
      setUnread({});
      setNicknames({});
    }),
  };
}

export type PrivateMessages = ReturnType<typeof usePrivateMessages>;
