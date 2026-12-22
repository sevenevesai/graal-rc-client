import { describe, expect, it } from 'vitest';
import { parseServerFlags } from '../../electron/protocol/client/server-flags';

const HEADER = '!J4';
const parse = (text: string) => parseServerFlags(Buffer.from(HEADER + text, 'latin1'));

describe('parseServerFlags', () => {
  it('splits at byte 0x81', () => {
    expect(parse('server.a=1\x81serverr.b=two words\x81server.c=')).toEqual([
      'server.a=1',
      'serverr.b=two words',
      'server.c=',
    ]);
  });

  it('splits at a pipe only where another flag starts', () => {
    expect(parse('server.a=x|y|z|server.b=2')).toEqual(['server.a=x|y|z', 'server.b=2']);
  });

  it('leaves flag names inside quotes alone', () => {
    expect(parse('server.a="see |server.b=2"|server.c=3')).toEqual([
      'server.a="see |server.b=2"',
      'server.c=3',
    ]);
  });

  it('allows spaces and equals signs', () => {
    expect(parse('server.my flag=a=b')).toEqual(['server.my flag=a=b']);
  });

  it('keeps every flag of a long list', () => {
    const flags = Array.from({ length: 2500 }, (_, i) => `server.flag${i}=${i}`);
    expect(parse(flags.join('|'))).toEqual(flags);
  });

  it('returns nothing for an empty packet or one without flags', () => {
    expect(parseServerFlags(Buffer.alloc(0))).toEqual([]);
    expect(parse('')).toEqual([]);
    expect(parse('something else')).toEqual([]);
  });
});
