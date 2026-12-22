import { describe, expect, it } from 'vitest';
import { tokenizeMessage } from '../../src/features/chat/message-tokens';

describe('tokenizeMessage', () => {
  it('returns plain text as a single token', () => {
    expect(tokenizeMessage('hello there')).toEqual([{ type: 'text', content: 'hello there' }]);
    expect(tokenizeMessage('')).toEqual([{ type: 'text', content: '' }]);
  });

  it('turns a PM marker into a link', () => {
    expect(tokenizeMessage('[PM_LINK|player1|Player One|42] has sent you a PM')).toEqual([
      { type: 'pm-link', account: 'player1', nickname: 'Player One', playerId: 42 },
      { type: 'text', content: ' has sent you a PM' },
    ]);
  });

  it('accepts colons in the account and an empty nickname', () => {
    expect(tokenizeMessage('[PM_LINK|pc:123||7]')).toEqual([
      { type: 'pm-link', account: 'pc:123', nickname: '', playerId: 7 },
    ]);
  });

  it('links files with and without a folder', () => {
    expect(tokenizeMessage('Found levels/town/inn_1.nw and Logo.PNG')).toEqual([
      { type: 'text', content: 'Found ' },
      { type: 'file-link', path: 'levels/town/inn_1.nw', extension: 'nw' },
      { type: 'text', content: ' and ' },
      { type: 'file-link', path: 'Logo.PNG', extension: 'PNG' },
    ]);
  });

  it('leaves words with an unknown extension alone', () => {
    expect(tokenizeMessage('see notes.pdf')).toEqual([{ type: 'text', content: 'see notes.pdf' }]);
  });

  it('links a web address as a whole, even when it ends in a file name', () => {
    expect(tokenizeMessage('look: https://example.com/a/map.png')).toEqual([
      { type: 'text', content: 'look: ' },
      { type: 'url-link', url: 'https://example.com/a/map.png' },
    ]);
  });

  it('keeps sentence punctuation out of an address', () => {
    expect(tokenizeMessage('(see https://example.com/help).')).toEqual([
      { type: 'text', content: '(see ' },
      { type: 'url-link', url: 'https://example.com/help' },
      { type: 'text', content: ').' },
    ]);
  });

  it('never loses text', () => {
    const message = 'a.nw, https://example.com!, b.png';
    const text = tokenizeMessage(message).map((token) => {
      if (token.type === 'text') return token.content;
      if (token.type === 'file-link') return token.path;
      return token.type === 'url-link' ? token.url : '';
    });
    expect(text.join('')).toBe(message);
  });
});
