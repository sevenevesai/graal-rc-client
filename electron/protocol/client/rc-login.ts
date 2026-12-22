import * as os from 'node:os';
import type { Credential } from '../connection/credential';
import { ClientType } from '../connection/client-type';
import { printableText } from '../util/disconnect-reason';
import { buildPacket } from '../util/packet-writer';

const CLIENT_VERSION = 'GSERV025';
const COMPUTER_ID_LENGTH = 32;
const REFUSAL_SCAN_CHARS = 200;

export function buildRcLogin(seed: number, credential: Credential): Buffer {
  const computer = computerId(javaHashCode(os.hostname()) + javaHashCode(credential.username));
  return buildPacket(ClientType.CLIENTRC2, (packet) => {
    packet.writeInt8(seed);
    packet.writeString(CLIENT_VERSION);
    packet.writeLength8String(credential.username);
    packet.writeLength8String(credential.password);
    // Identity of the computer: platform, two ids and a system version. The ids are a hash of the
    // computer and account names, so they stay the same between logins.
    packet.writeString(`mac,${computer},${computer},""`);
  });
}

function computerId(seed: number): string {
  let hash = seed;
  let id = '';
  for (let i = 0; i < COMPUTER_ID_LENGTH; i++) {
    id += Math.abs(hash % 16)
      .toString(16)
      .toUpperCase();
    hash = Math.imul(hash, 31);
  }
  return id;
}

/** `String.hashCode()` of Java. */
function javaHashCode(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0;
  return hash;
}

/**
 * The server's message when the account may not log in from this IP address, or null. It does not
 * come in a packet with an id of its own, so this looks at raw frames. Only valid before the login
 * succeeds: file contents and listings can contain the same words.
 */
export function findIpRefusal(frame: Buffer): string | null {
  const text = frame.toString('ascii', 0, REFUSAL_SCAN_CHARS);
  const words = text.toLowerCase();
  if (!words.includes('ip')) return null;
  if (!words.includes('range') && !words.includes('not listed')) return null;
  const start = text.search(/[A-Z][a-z]+\s+IP/i);
  return printableText(start > 0 ? text.slice(start) : text);
}
