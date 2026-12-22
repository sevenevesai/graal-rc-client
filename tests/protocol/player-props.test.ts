import { describe, expect, it } from 'vitest';
import { parsePlayerProps, writePlayerProps } from '../../electron/protocol/client/player-props';
import { PacketReader } from '../../electron/protocol/util/packet-reader';
import { PacketWriter } from '../../electron/protocol/util/packet-writer';

const LISTS_MARKER = Buffer.from([0x92, 0x7e]);

function payload(write: (packet: PacketWriter) => void): Buffer {
  const packet = new PacketWriter();
  write(packet);
  return packet.getBytes();
}

function writeHeader(packet: PacketWriter): void {
  packet.writeInt16(300);
  packet.writeLength8String('player1');
  packet.writeLength8String('main');
}

function writeLists(packet: PacketWriter): void {
  packet.writeBytes(LISTS_MARKER);
  packet.writeInt16(2);
  packet.writeLength8String('client.quest=done');
  packet.writeLength8String('flag');
  packet.writeInt16(1);
  packet.writeLength8String('town.nw:3:4');
  packet.writeInt8(2);
  packet.writeLength8String('Bow');
  packet.writeLength8String('Tools/Trade');
}

const LISTS = {
  flags: ['client.quest=done', 'flag'],
  chests: ['town.nw:3:4'],
  weapons: ['Bow', 'Tools/Trade'],
};

const complete = payload((packet) => {
  writeHeader(packet);
  packet.writeInt8(9);
  packet.writeInt8(0);
  packet.writeLength8String('Nick');
  packet.writeInt8(1);
  packet.writeInt8(6);
  packet.writeInt8(3); // Rupees, which are skipped.
  packet.writeInt40(1_000_000);
  packet.writeInt8(8); // Custom sword.
  packet.writeInt8(32);
  packet.writeLength8String('mysword.png');
  packet.writeInt8(9); // Standard shield.
  packet.writeInt8(2);
  packet.writeInt8(11); // Custom head: the length is part of the value.
  packet.writeInt8(100 + 'myhead.png'.length);
  packet.writeString('myhead.png');
  packet.writeInt8(13);
  for (const color of [1, 2, 3, 4, 5]) packet.writeInt8(color);
  packet.writeInt8(19); // Position, which is skipped.
  packet.writeInt16(400);
  packet.writeInt8(20);
  packet.writeLength8String('town.nw');
  packet.writeString('unknown extension');
  writeLists(packet);
});

describe('parsePlayerProps', () => {
  it('reads properties of every type and the lists after the marker', () => {
    expect(parsePlayerProps(complete)).toMatchObject({
      playerId: 300,
      account: 'player1',
      world: 'main',
      nickname: 'Nick',
      maxPower: 6,
      swordPower: 2,
      swordImage: 'mysword.png',
      shieldPower: 2,
      shieldImage: 'shield2.png',
      headImage: 'myhead.png',
      colors: { skin: 1, coat: 2, sleeves: 3, shoes: 4, belt: 5 },
      level: 'town.nw',
      ...LISTS,
    });
  });

  it('stops at the end of the properties when the announced count is too high', () => {
    const props = parsePlayerProps(
      payload((packet) => {
        writeHeader(packet);
        packet.writeInt8(40);
        packet.writeInt8(1);
        packet.writeInt8(6);
        packet.writeInt8(0); // Lower than the last id, so not a property.
        packet.writeString('extension');
        writeLists(packet);
      }),
    );
    expect(props).toMatchObject({ maxPower: 6, nickname: '', ...LISTS });
  });

  it('finds the body image in the extension when the property is missing', () => {
    const props = parsePlayerProps(
      payload((packet) => {
        writeHeader(packet);
        packet.writeInt8(0);
        packet.writeBytes(Buffer.from([0x40, 0x21, 0x43]));
        packet.writeLength8String('body3.png');
        writeLists(packet);
      }),
    );
    expect(props).toMatchObject({ bodyImage: 'body3.png', ...LISTS });
  });

  it('stops reading a list whose entries do not fit', () => {
    const props = parsePlayerProps(
      payload((packet) => {
        writeHeader(packet);
        packet.writeInt8(0);
        packet.writeBytes(LISTS_MARKER);
        packet.writeInt16(3);
        packet.writeLength8String('complete');
        packet.writeInt8(50);
        packet.writeString('cut');
      }),
    );
    expect(props.flags).toEqual(['complete']);
  });

  it('keeps what it can read of a packet that was cut short', () => {
    for (let length = 0; length < complete.length; length++) {
      expect(() => parsePlayerProps(complete.subarray(0, length))).not.toThrow();
    }
    const cut = parsePlayerProps(complete.subarray(0, complete.indexOf('mysword') + 2));
    expect(cut).toMatchObject({ account: 'player1', nickname: 'Nick', maxPower: 6, weapons: [] });
  });
});

describe('writePlayerProps', () => {
  /** Reads the header, then returns the reader at the property count. */
  function readerFor(props: Parameters<typeof writePlayerProps>[2]): PacketReader {
    const reader = new PacketReader(
      payload((packet) => writePlayerProps(packet, 'player1', props)),
    );
    expect(reader.readLength8String()).toBe('player1');
    return reader;
  }

  it('sends only the given properties, in ascending order, then all three lists', () => {
    const reader = readerFor({ world: 'main', level: 'a.nw', nickname: 'Nick', flags: ['a=1'] });
    expect(reader.readLength8String()).toBe('main');
    expect(reader.readInt8()).toBe(2);
    expect(reader.readInt8()).toBe(0);
    expect(reader.readLength8String()).toBe('Nick');
    expect(reader.readInt8()).toBe(20);
    expect(reader.readLength8String()).toBe('a.nw');
    expect(reader.readInt16()).toBe(1);
    expect(reader.readLength8String()).toBe('a=1');
    expect(reader.readInt16()).toBe(0);
    expect(reader.readInt8()).toBe(0);
    expect(reader.available()).toBe(false);
  });

  it.each([
    [{ swordPower: 2, swordImage: 'sword2.png' }, [2]],
    [{ swordPower: 0, swordImage: 'sword2.png' }, [0]],
    [{ swordPower: 2, swordImage: 'x.png' }, [32, 5, 'x.png']],
    [{ swordPower: 9, swordImage: 'sword2.png' }, [39, 10, 'sword2.png']],
    [{ shieldPower: 2, shieldImage: 'x.png' }, [12, 5, 'x.png']],
    [{ headImage: 'head12.png' }, [12]],
    [{ headImage: 'head123.png' }, [111, 'head123.png']],
  ])('encodes images %j', (props, expected) => {
    const reader = readerFor(props);
    reader.readLength8String();
    expect(reader.readInt8()).toBe(1);
    reader.readInt8();
    for (const value of expected) {
      if (typeof value === 'number') expect(reader.readInt8()).toBe(value);
      else expect(reader.readString(value.length)).toBe(value);
    }
  });
});
