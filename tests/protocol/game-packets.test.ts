import { from } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { splitGamePackets } from '../../electron/protocol/connection/game-packets';
import { buildPacket } from '../../electron/protocol/util/packet-writer';

const RAWDATA = 100;

/** Wraps a packet the way servers wrap binary data. */
function wrapped(packet: Buffer): Buffer {
  return Buffer.concat([buildPacket(RAWDATA, (raw) => raw.writeInt24(packet.length)), packet]);
}

function packetsFrom(...frames: Buffer[]): string[] {
  const packets: string[] = [];
  from(frames)
    .pipe(splitGamePackets('rc'))
    .subscribe((packet) => packets.push(packet.toString('latin1')));
  return packets;
}

describe('splitGamePackets', () => {
  it('splits a frame that holds several packets', () => {
    expect(packetsFrom(Buffer.from('one\ntwo\n'))).toEqual(['one', 'two']);
  });

  it('joins a packet that spans frames and holds back an unfinished one', () => {
    const frames = ['on', 'e', '\ntw', 'o\nthr'].map((text) => Buffer.from(text));
    expect(packetsFrom(...frames)).toEqual(['one', 'two']);
  });

  it('unwraps raw packets, whose content may contain newlines', () => {
    const stream = Buffer.concat([
      wrapped(Buffer.from('fbinary\n\ndata\n')),
      Buffer.from('plain\n'),
    ]);
    expect(packetsFrom(stream)).toEqual(['fbinary\n\ndata', 'plain']);
  });

  it('gives the same packets for every way to cut the stream', () => {
    const stream = Buffer.concat([
      Buffer.from('a\n'),
      wrapped(Buffer.from('b\n\n\n')),
      Buffer.from('c\n'),
      wrapped(Buffer.from('no newline at the end')),
    ]);
    for (let cut = 0; cut <= stream.length; cut++) {
      expect(packetsFrom(stream.subarray(0, cut), stream.subarray(cut))).toEqual([
        'a',
        'b\n\n',
        'c',
        'no newline at the end',
      ]);
    }
  });
});
