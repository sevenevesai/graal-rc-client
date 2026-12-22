import { describe, expect, it } from 'vitest';
import { parseLocalCommand } from '../../src/features/chat/chat-commands';
import {
  addEntry,
  EMPTY_HISTORY,
  recall,
  stopRecalling,
  type InputHistory,
} from '../../src/features/chat/input-history';

describe('parseLocalCommand', () => {
  it('recognises the commands the app answers itself', () => {
    expect(parseLocalCommand('/open player1')).toEqual({
      type: 'open-player',
      account: 'player1',
      tab: 'attributes',
    });
    expect(parseLocalCommand('  /OpenRights player1 ')).toMatchObject({ tab: 'rights' });
    expect(parseLocalCommand('/opencomments Some Name')).toEqual({
      type: 'open-comments',
      name: 'Some Name',
    });
    expect(parseLocalCommand('/clear')).toEqual({ type: 'clear', allChannels: false });
    expect(parseLocalCommand('/clear ALL')).toEqual({ type: 'clear', allChannels: true });
  });

  it('leaves everything else to the server', () => {
    expect(parseLocalCommand('hello /open')).toBeNull();
    expect(parseLocalCommand('/open')).toBeNull();
    expect(parseLocalCommand('/openacc player1')).toBeNull();
    expect(parseLocalCommand('/find *.nw')).toBeNull();
  });
});

describe('input history', () => {
  const history = ['first', 'second'].reduce(addEntry, EMPTY_HISTORY);
  const press = (keys: readonly (1 | -1)[], start: InputHistory, draft: string) => {
    let state = { history: start, text: draft };
    for (const key of keys) state = recall(state.history, key, state.text) ?? state;
    return state;
  };

  it('walks back through sent lines and returns to the draft', () => {
    expect(press([1], history, 'draft').text).toBe('second');
    expect(press([1, 1], history, 'draft').text).toBe('first');
    expect(press([1, 1, -1], history, 'draft').text).toBe('second');
    expect(press([1, 1, -1, -1], history, 'draft').text).toBe('draft');
  });

  it('stops at both ends', () => {
    expect(recall(history, -1, 'draft')).toBeNull();
    expect(recall(press([1, 1], history, '').history, 1, 'first')).toBeNull();
    expect(recall(EMPTY_HISTORY, 1, 'draft')).toBeNull();
  });

  it('skips empty lines and immediate repeats', () => {
    expect(addEntry(history, 'second').entries).toEqual(['first', 'second']);
    expect(addEntry(history, '').entries).toEqual(['first', 'second']);
    expect(addEntry(history, 'first').entries).toEqual(['first', 'second', 'first']);
  });

  it('starts from the newest line again after an edit', () => {
    const { history: recalled } = press([1, 1], history, '');
    expect(recall(stopRecalling(recalled), 1, 'edited')?.text).toBe('second');
  });
});
