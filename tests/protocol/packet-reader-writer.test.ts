import { describe, expect, it } from 'vitest';
import { PacketReader } from '../../electron/protocol/util/packet-reader';
import { buildPacket, PacketWriter } from '../../electron/protocol/util/packet-writer';

function written(write: (packet: PacketWriter) => void): Buffer {
  const packet = new PacketWriter();
  write(packet);
  return packet.getBytes();
}

describe('integers', () => {
  it.each([
    ['Int8', [0, 1, 127, 223]],
    ['Int16', [0, 127, 128, 16_383]],
    ['Int24', [0, 128, 16_384, 2_097_151]],
    ['Int32', [0, 2_097_152, 268_435_455]],
    ['Int40', [0, 268_435_456, 1_700_000_000, 2 ** 32 - 1]],
  ] as const)('round-trips %s', (type, values) => {
    for (const value of values) {
      const reader = new PacketReader(written((packet) => packet[`write${type}`](value)));
      expect(reader[`read${type}`]()).toBe(value);
      expect(reader.available()).toBe(false);
    }
  });

  it('writes seven bits per byte, each offset by 32', () => {
    expect([...written((packet) => packet.writeInt24(0x4081))]).toEqual([0x21, 0x21, 0x21]);
  });
});

describe('text', () => {
  it('round-trips length-prefixed Latin-1', () => {
    const reader = new PacketReader(
      written((packet) => {
        packet.writeLength8String('Zoë');
        packet.writeLength8String('');
        packet.writeString('rest');
      }),
    );
    expect(reader.readLength8String()).toBe('Zoë');
    expect(reader.readLength8String()).toBe('');
    expect(reader.readString()).toBe('rest');
  });

  it('cuts length-prefixed text to what the prefix can express', () => {
    const reader = new PacketReader(
      written((packet) => packet.writeLength8String('x'.repeat(300))),
    );
    expect(reader.readLength8String()).toHaveLength(223);
  });

  it('keeps newlines out of script text on the wire', () => {
    const bytes = written((packet) => packet.writeScriptText('one\r\ntwo\n'));
    expect(bytes.includes('\n')).toBe(false);
    expect(new PacketReader(bytes).readScriptText()).toBe('one\r\ntwo\r\n');
  });

  it('round-trips CommaText', () => {
    const bytes = written((packet) => packet.writeCommaText('one\n\ntwo "three"'));
    expect(new PacketReader(bytes).readCommaText()).toBe('one\r\n\r\ntwo "three"');
  });
});

describe('the end of the packet', () => {
  it('makes a strict reader throw instead of returning part of a value', () => {
    const reads: Array<(reader: PacketReader) => unknown> = [
      (reader) => reader.readInt40(),
      (reader) => reader.readLength8String(),
      (reader) => reader.readLength8Buffer(),
      (reader) => reader.read(4),
      (reader) => reader.skip(4),
    ];
    for (const read of reads) {
      const reader = new PacketReader(Buffer.from([0x29, 0x41, 0x42]));
      expect(() => read(reader)).toThrow(/Packet ended early/);
    }
    expect(() => new PacketReader(Buffer.alloc(0)).peekInt8()).toThrow(RangeError);
  });

  it('makes a tolerant reader use zeros and shorter text', () => {
    const reader = PacketReader.tolerant(Buffer.from([0x29, 0x41, 0x42]));
    expect(reader.readLength8String()).toBe('AB');
    expect(reader.readInt40()).toBe(0);
    expect(reader.readLength8String()).toBe('');
    expect(reader.remaining()).toBe(0);

    expect(PacketReader.tolerant(Buffer.from([0x21])).readInt16()).toBe(128);
  });
});

it('buildPacket frames a payload with its id and a newline', () => {
  expect(buildPacket(79, (packet) => packet.writeString('hi')).toString('latin1')).toBe('ohi\n');
  expect(buildPacket(0)).toEqual(Buffer.from([0x20, 0x0a]));
});
