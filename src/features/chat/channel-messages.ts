import { tokenizeMessage, type MessageToken } from './message-tokens';

/** The channel every server has; the others are IRC channels the server joins the account to. */
export const RC_CHAT = 'RC Chat';

export const MAX_MESSAGES_PER_CHANNEL = 5000;

export interface ChatMessage {
  readonly id: string;
  readonly source: string;
  readonly message: string;
  readonly timestamp: Date;
  readonly tokens: readonly MessageToken[];
}

export type ChannelMessages = Readonly<Record<string, ChatMessage[]>>;

let messageCount = 0;

export function createChatMessage(
  source: string,
  message: string,
  timestamp = new Date(),
): ChatMessage {
  return {
    id: String(messageCount++),
    source,
    message,
    timestamp,
    tokens: tokenizeMessage(message),
  };
}

/** Append to a channel, dropping its oldest messages beyond `MAX_MESSAGES_PER_CHANNEL`. */
export function addMessageToChannel(
  channels: ChannelMessages,
  channel: string,
  message: ChatMessage,
): ChannelMessages {
  const messages = [...(channels[channel] ?? []), message];
  return { ...channels, [channel]: messages.slice(-MAX_MESSAGES_PER_CHANNEL) };
}
