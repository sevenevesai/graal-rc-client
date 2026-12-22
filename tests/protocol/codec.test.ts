import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Codec } from '../../electron/protocol/codec/codec';
import { Format } from '../../electron/protocol/codec/format';
import { Scrambler } from '../../electron/protocol/codec/scrambler';

/** `hello graal`, compressed by the bzip2 reference implementation. */
const BZIP2_HELLO = Buffer.from(
  '425a68393141592653594ddd0d090000029180400022c490002000310c0820699a905385368f1772453850904ddd0d09',
  'hex',
);
const SEED = 42;

const bodies = [
  Buffer.from('short'),
  Buffer.from('a longer body that is worth compressing, compressing, compressing'),
  Buffer.alloc(5000, 'graal '),
  Buffer.from([0, 255, 10, 13]),
];

describe('Codec', () => {
  it.each([
    ['DYNAMIC', Format.DYNAMIC],
    ['PLAINTEXT', Format.PLAINTEXT],
    ['PLAINTEXT_SCRAMBLE', Format.PLAINTEXT_SCRAMBLE],
    ['ZLIB', Format.ZLIB],
    ['ZLIB_SCRAMBLE', Format.ZLIB_SCRAMBLE],
  ] as const)('round-trips a series of frames in %s', (_, format) => {
    const sender = new Codec(SEED);
    const receiver = new Codec(SEED);
    for (const body of bodies) {
      expect(receiver.decipher(format, sender.cipher(format, body))).toEqual(body);
    }
  });

  it('tags dynamic frames with the format it chose', () => {
    const codec = new Codec(SEED);
    expect(codec.cipher(Format.DYNAMIC, bodies[0])[0]).toBe(Format.PLAINTEXT_SCRAMBLE);
    expect(codec.cipher(Format.DYNAMIC, bodies[1])[0]).toBe(Format.ZLIB_SCRAMBLE);
  });

  it('reads bzip2, which only servers send', () => {
    const scrambled = new Scrambler(SEED).light(BZIP2_HELLO);
    const tagged = Buffer.concat([Buffer.from([Format.BZIP2_SCRAMBLE]), scrambled]);
    expect(new Codec(SEED).decipher(Format.BZIP2, BZIP2_HELLO).toString()).toBe('hello graal');
    expect(new Codec(SEED).decipher(Format.DYNAMIC, tagged).toString()).toBe('hello graal');
  });

  it('cannot decode a frame after a skipped one', () => {
    const sender = new Codec(SEED);
    const receiver = new Codec(SEED);
    sender.cipher(Format.PLAINTEXT_SCRAMBLE, bodies[0]);
    const second = sender.cipher(Format.PLAINTEXT_SCRAMBLE, bodies[0]);
    expect(receiver.decipher(Format.PLAINTEXT_SCRAMBLE, second)).not.toEqual(bodies[0]);
  });

  it('refuses a body that does not fit into a frame, and stays in step', () => {
    const sender = new Codec(SEED);
    const receiver = new Codec(SEED);
    expect(() => sender.cipher(Format.DYNAMIC, randomBytes(70_000))).toThrow('Too large to send');
    const next = sender.cipher(Format.DYNAMIC, bodies[1]);
    expect(receiver.decipher(Format.DYNAMIC, next)).toEqual(bodies[1]);
  });

  it('throws on a body that does not decompress', () => {
    const garbage = Buffer.from('not compressed at all');
    expect(() => new Codec(SEED).decipher(Format.ZLIB, garbage)).toThrow();
    expect(() => new Codec(SEED).decipher(Format.BZIP2, garbage)).toThrow();
  });
});
