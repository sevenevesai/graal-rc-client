import { describe, expect, it } from 'vitest';
import { formatIrcMessage, parseIrcEvent } from '../../electron/protocol/client/irc-text';
import { parseNcAnnouncement, parseNcLocation } from '../../electron/protocol/client/nc-address';
import { findIpRefusal } from '../../electron/protocol/client/rc-login';

describe('IRC text', () => {
  it('reads joins and messages', () => {
    expect(parseIrcEvent('GraalEngine,irc,join,#staff ')).toEqual({
      type: 'join',
      channel: '#staff',
    });
    expect(parseIrcEvent('GraalEngine,irc,privmsg,"A, B",#staff,"hello, all"')).toEqual({
      type: 'message',
      source: 'A, B',
      channel: '#staff',
      message: 'hello, all',
    });
  });

  it('ignores incomplete events and other services', () => {
    expect(parseIrcEvent('GraalEngine,irc,privmsg,player1,#staff')).toBeNull();
    expect(parseIrcEvent('GraalEngine,irc,join')).toBeNull();
    expect(parseIrcEvent('GraalEngine,lister,serverlist')).toBeNull();
  });

  it('quotes fields that need it when sending', () => {
    expect(formatIrcMessage('Nick', '#staff', 'say "hi", ok')).toBe(
      'GraalEngine,irc,privmsg,Nick,#staff,"say ""hi"", ok"',
    );
  });
});

describe('NPC-Server address', () => {
  it('reads the chat announcement and replaces a loopback host', () => {
    expect(parseNcAnnouncement('#NC 10.0.0.5 14901', 'example.org')).toEqual({
      host: '10.0.0.5',
      port: 14901,
      token: undefined,
    });
    expect(parseNcAnnouncement('#NC 127.0.0.1 14901 some token', 'example.org')).toEqual({
      host: 'example.org',
      port: 14901,
      token: 'some token',
    });
    expect(parseNcAnnouncement('#NC?', 'example.org')).toBeNull();
    expect(parseNcAnnouncement('player1: hello there you', 'example.org')).toBeNull();
  });

  it('finds the address in a location answer', () => {
    expect(parseNcLocation('location,127.0.0.1,14901', 'example.org')).toEqual({
      host: 'example.org',
      port: 14901,
    });
    expect(parseNcLocation('location,offline', 'example.org')).toBeNull();
    expect(parseNcLocation('location,10.0.0.5,0', 'example.org')).toBeNull();
  });
});

it('findIpRefusal extracts the message from the bytes around it', () => {
  const refusal = Buffer.from('0\x05\x00Your IP is not in the allowed range\n', 'latin1');
  expect(findIpRefusal(refusal)).toBe('Your IP is not in the allowed range');
  expect(findIpRefusal(Buffer.from('Welcome to the server\n'))).toBeNull();
  expect(findIpRefusal(Buffer.from('ship.png\n'))).toBeNull();
});
