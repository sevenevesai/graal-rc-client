/**
 * In-memory buffer of RC chat, shared by the MCP and mobile HTTP APIs. It lives for one
 * connection: `clearChatHistory` runs on disconnect, but ids keep counting so a polling client's
 * `sinceId` stays valid across reconnects.
 */

export interface ChatMessage {
  id: number;
  source: string;
  message: string;
  channel: string;
  timestamp: Date;
}

interface ChatQuery {
  channel?: string;
  limit?: number;
  sinceId?: number;
  beforeId?: number;
  sinceTimestamp?: number;
}

/** Matches the desktop chat panel's per-channel cap so mobile can scroll back as far. */
const MAX_MESSAGES_PER_CHANNEL = 5000;
/** The only channel the mobile client can send to, so it is always listed first. */
const PRIMARY_CHANNEL = 'RC Chat';

let history: ChatMessage[] = [];
let lastId = 0;

export function addChatMessage(source: string, message: string, channel = PRIMARY_CHANNEL): void {
  lastId++;
  history.push({ id: lastId, source, message, channel, timestamp: new Date() });

  // Messages arrive one at a time, so at most one message of this channel is over the cap.
  let count = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].channel === channel && ++count > MAX_MESSAGES_PER_CHANNEL) {
      history.splice(i, 1);
      break;
    }
  }
}

export function getCurrentMessageId(): number {
  return lastId;
}

export function clearChatHistory(): void {
  history = [];
}

/** `hasMore` tells a scroll-up client that older messages remain beyond the returned window. */
export function getChatHistory(query: ChatQuery): {
  messages: ChatMessage[];
  lastId: number;
  hasMore: boolean;
} {
  const { channel, limit, sinceId, beforeId, sinceTimestamp } = query;
  let messages = channel ? history.filter((m) => m.channel === channel) : history.slice();
  if (sinceId !== undefined) messages = messages.filter((m) => m.id > sinceId);
  if (beforeId !== undefined) messages = messages.filter((m) => m.id < beforeId);
  if (sinceTimestamp) {
    const since = new Date(sinceTimestamp);
    messages = messages.filter((m) => m.timestamp > since);
  }

  let hasMore = false;
  if (limit && limit > 0 && messages.length > limit) {
    hasMore = true;
    messages = messages.slice(-limit);
  }
  return { messages, lastId, hasMore };
}

/**
 * The latest `perChannelLimit` messages of every channel with history, for a client's first
 * load. A flat window across all channels would starve quiet channels of both history and tab.
 */
export function getChatSnapshot(perChannelLimit: number): {
  channels: string[];
  history: Record<string, { messages: ChatMessage[]; hasMore: boolean }>;
  lastId: number;
} {
  // Remaining channels follow in first-appearance order, matching the desktop's tab order.
  const channels = [...new Set([PRIMARY_CHANNEL, ...history.map((m) => m.channel)])];
  const perChannel: Record<string, { messages: ChatMessage[]; hasMore: boolean }> = {};
  for (const channel of channels) {
    const { messages, hasMore } = getChatHistory({ channel, limit: perChannelLimit });
    perChannel[channel] = { messages, hasMore };
  }
  return { channels, history: perChannel, lastId };
}
