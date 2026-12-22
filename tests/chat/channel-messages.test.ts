import { describe, expect, it } from 'vitest';
import {
  addMessageToChannel,
  createChatMessage,
  MAX_MESSAGES_PER_CHANNEL,
  type ChannelMessages,
} from '../../src/features/chat/channel-messages';

describe('addMessageToChannel', () => {
  it('starts a channel with its first message', () => {
    const message = createChatMessage('RC', 'hello');
    expect(addMessageToChannel({}, '#staff', message)).toEqual({ '#staff': [message] });
  });

  it('leaves other channels untouched', () => {
    const before: ChannelMessages = { '#staff': [createChatMessage('RC', 'one')] };
    const after = addMessageToChannel(before, 'RC Chat', createChatMessage('RC', 'two'));
    expect(after['#staff']).toBe(before['#staff']);
    expect(before['RC Chat']).toBeUndefined();
  });

  it('drops the oldest message of a full channel', () => {
    const full = Array.from({ length: MAX_MESSAGES_PER_CHANNEL }, (_, i) =>
      createChatMessage('RC', `message ${i}`),
    );
    const newest = createChatMessage('RC', 'newest');
    const { log } = addMessageToChannel({ log: full }, 'log', newest);
    expect(log).toHaveLength(MAX_MESSAGES_PER_CHANNEL);
    expect(log[0].message).toBe('message 1');
    expect(log.at(-1)).toBe(newest);
  });
});

describe('createChatMessage', () => {
  it('gives every message its own id', () => {
    const at = new Date(0);
    expect(createChatMessage('RC', 'x', at).id).not.toBe(createChatMessage('RC', 'x', at).id);
  });
});
