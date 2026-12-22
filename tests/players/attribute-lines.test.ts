import { describe, expect, it } from 'vitest';
import {
  parseAttributeLines,
  restorableAttributes,
} from '../../src/features/players/attribute-lines';

describe('parseAttributeLines', () => {
  it('splits on either line ending, skips blank lines and keeps other whitespace', () => {
    expect(parseAttributeLines('quest=1\r\ntitle=Sir \n\nclient.x=2')).toEqual([
      'quest=1',
      'title=Sir ',
      'client.x=2',
    ]);
  });
});

describe('restorableAttributes', () => {
  it('returns flags and weapons as text', () => {
    const snapshot = JSON.stringify({ flags: ['a=1', 'b'], weapons: ['Bow'], arrowCount: 5 });
    expect(restorableAttributes(snapshot)).toEqual({ flags: 'a=1\nb', weapons: 'Bow' });
  });

  it('treats missing lists as empty', () => {
    expect(restorableAttributes('{}')).toEqual({ flags: '', weapons: '' });
  });
});
