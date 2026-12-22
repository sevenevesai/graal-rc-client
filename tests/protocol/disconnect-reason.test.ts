import { describe, expect, it } from 'vitest';
import { isFatalDisconnect } from '../../electron/protocol/client/nc-client';
import {
  cleanDisconnectReason,
  describeDisconnectArtifact,
  isPlausibleDisconnectReason,
  MAX_DISCONNECT_REASON_LENGTH,
} from '../../electron/protocol/util/disconnect-reason';

describe('isPlausibleDisconnectReason', () => {
  it.each([
    '',
    'Server is restarting',
    'Line one\r\nline two',
    "\x02\x05You don't have admin rights",
  ])('accepts %j', (reason) => expect(isPlausibleDisconnectReason(reason)).toBe(true));

  it('rejects text that is too long for a reason', () => {
    expect(isPlausibleDisconnectReason('a'.repeat(MAX_DISCONNECT_REASON_LENGTH))).toBe(true);
    expect(isPlausibleDisconnectReason('a'.repeat(MAX_DISCONNECT_REASON_LENGTH + 1))).toBe(false);
  });

  it('rejects listing data', () => {
    expect(isPlausibleDisconnectReason('a.nw\x9c\x81\x83\x01\xff\x90')).toBe(false);
  });
});

it('cleanDisconnectReason drops leading bytes and control characters', () => {
  expect(cleanDisconnectReason('\x03xx Connection  closed\x00by server\n')).toBe(
    'Connection closed by server',
  );
  expect(cleanDisconnectReason('restarting')).toBe('restarting');
});

describe('describeDisconnectArtifact', () => {
  const framing = { frameEncryptedSize: 100, frameDecryptedSize: 300, decipherErrors: 0 };

  it('shows the data and the frame it came from', () => {
    const line = describeDisconnectArtifact('ab\x01', framing);
    expect(line).toContain('len=3 head=0x616201 preview="ab."');
    expect(line).toContain('frame=100->300B');
  });

  it('names the likely cause', () => {
    const causeWith = (change: Partial<typeof framing>) =>
      describeDisconnectArtifact('x', { ...framing, ...change }).split('likelyCause=')[1];
    expect(causeWith({})).toBe('internal-0x0A-in-payload');
    expect(causeWith({ frameEncryptedSize: 65_100 })).toBe('frame-size-overflow');
    expect(causeWith({ decipherErrors: 1 })).toBe('decipher-desync');
  });
});

it('isFatalDisconnect recognises refusals only', () => {
  expect(isFatalDisconnect("You don't have admin rights on this server")).toBe(true);
  expect(isFatalDisconnect('Error: [DISCONNECT] Your account is BANNED')).toBe(true);
  expect(isFatalDisconnect('Server is restarting')).toBe(false);
  expect(isFatalDisconnect('Login timed out')).toBe(false);
});
