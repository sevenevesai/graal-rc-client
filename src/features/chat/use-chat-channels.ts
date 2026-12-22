import { useEffect, useState } from 'react';
import { invoke, onEvent } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import {
  addMessageToChannel,
  createChatMessage,
  RC_CHAT,
  type ChannelMessages,
} from './channel-messages';

/** Joined channels and their messages. `logFolder` is where to also write them, if anywhere. */
export function useChatChannels(logFolder: string | null) {
  const [channels, setChannels] = useState<readonly string[]>([RC_CHAT]);
  const [messages, setMessages] = useState<ChannelMessages>({});
  const [active, setActive] = useState(RC_CHAT);

  const receive = useStableCallback((source: string, message: string, channel: string) => {
    setMessages((prev) => addMessageToChannel(prev, channel, createChatMessage(source, message)));
    if (!logFolder) return;
    invoke('log-chat-message', { logFolder, source, message, channel }).catch((error: unknown) =>
      console.error('Could not write the chat log:', error),
    );
  });

  // Subscribed for the whole session: the server sends its first messages during login.
  useEffect(() => {
    const unsubscribers = [
      onEvent('rc-chat', ({ source, message, channel }) => receive(source, message, channel)),
      onEvent('rc-channel-join', ({ channel }) =>
        setChannels((prev) => (prev.includes(channel) ? prev : [...prev, channel])),
      ),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [receive]);

  return {
    channels,
    messages,
    active,
    select: setActive,
    clear: useStableCallback((channel: string) =>
      setMessages((prev) => ({ ...prev, [channel]: [] })),
    ),
    clearAll: useStableCallback(() => setMessages({})),
    reset: useStableCallback(() => {
      setChannels([RC_CHAT]);
      setMessages({});
      setActive(RC_CHAT);
    }),
  };
}

export type ChatChannels = ReturnType<typeof useChatChannels>;
