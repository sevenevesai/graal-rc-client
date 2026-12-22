import { beforeEach, describe, expect, it } from 'vitest';
import {
  addChatMessage,
  clearChatHistory,
  getChatHistory,
  getChatSnapshot,
  getCurrentMessageId,
} from '../../electron/integrations/chat-history';

beforeEach(() => clearChatHistory());

describe('chat history', () => {
  it('numbers messages and keeps counting after a clear', () => {
    addChatMessage('a', 'one');
    addChatMessage('b', 'two');
    const before = getCurrentMessageId();
    clearChatHistory();
    addChatMessage('c', 'three');
    expect(getCurrentMessageId()).toBe(before + 1);
    expect(getChatHistory({}).messages.map((m) => m.message)).toEqual(['three']);
  });

  it('filters by channel and by id range', () => {
    addChatMessage('a', 'one');
    addChatMessage('a', 'two', 'Staff');
    addChatMessage('a', 'three');
    const all = getChatHistory({}).messages;
    expect(getChatHistory({ channel: 'Staff' }).messages.map((m) => m.message)).toEqual(['two']);
    expect(getChatHistory({ sinceId: all[0].id }).messages).toHaveLength(2);
    expect(getChatHistory({ beforeId: all[2].id }).messages).toHaveLength(2);
  });

  it('returns the newest messages of a limit and flags older ones', () => {
    for (let i = 0; i < 5; i++) addChatMessage('a', `m${i}`);
    const page = getChatHistory({ limit: 2 });
    expect(page.messages.map((m) => m.message)).toEqual(['m3', 'm4']);
    expect(page.hasMore).toBe(true);
    expect(getChatHistory({ limit: 10 }).hasMore).toBe(false);
  });

  it('puts RC Chat first in a snapshot, then channels in order of appearance', () => {
    addChatMessage('a', 'x', 'Staff');
    addChatMessage('a', 'y', 'Guild');
    const snapshot = getChatSnapshot(10);
    expect(snapshot.channels).toEqual(['RC Chat', 'Staff', 'Guild']);
    expect(snapshot.history['RC Chat'].messages).toEqual([]);
    expect(snapshot.history['Staff'].messages).toHaveLength(1);
  });
});
