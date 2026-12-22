import * as zlib from 'node:zlib';
import seekBzip from 'seek-bzip';
import { Format } from './format';
import { Scrambler } from './scrambler';

/** Smaller bodies are sent uncompressed. */
const MIN_COMPRESSED_BYTES = 0x30;
/** A frame announces its length in 16 bits, and may start with a format byte. */
const MAX_BODY_BYTES = 0xffff - 1;

/** There is no bzip2 compressor here. Servers use bzip2 for large bodies but accept zlib. */
export type OutboundFormat = Exclude<Format, typeof Format.BZIP2 | typeof Format.BZIP2_SCRAMBLE>;

/**
 * Encodes and decodes the transport frames of one connection. Scrambling depends on every earlier
 * frame, so a codec cannot be shared between connections or skip a frame.
 */
export class Codec {
  private readonly outbound: Scrambler;
  private readonly inbound: Scrambler;

  constructor(seed: number) {
    this.outbound = new Scrambler(seed);
    this.inbound = new Scrambler(seed);
  }

  /** Throws when the body does not fit into a frame. The codec stays usable. */
  cipher(format: OutboundFormat, input: Buffer): Buffer {
    switch (format) {
      case Format.DYNAMIC: {
        const chosen =
          input.length < MIN_COMPRESSED_BYTES ? Format.PLAINTEXT_SCRAMBLE : Format.ZLIB_SCRAMBLE;
        return Buffer.concat([Buffer.from([chosen]), this.cipher(chosen, input)]);
      }
      case Format.PLAINTEXT:
        return Buffer.from(input);
      case Format.PLAINTEXT_SCRAMBLE:
        return this.outbound.heavy(input);
      case Format.ZLIB:
        return compress(input);
      case Format.ZLIB_SCRAMBLE:
        return this.outbound.light(compress(input));
    }
  }

  /** Throws when the body does not decompress. */
  decipher(format: Format, input: Buffer): Buffer {
    switch (format) {
      case Format.DYNAMIC:
        return this.decipherTagged(input);
      case Format.PLAINTEXT:
        return Buffer.from(input);
      case Format.PLAINTEXT_SCRAMBLE:
        return this.inbound.heavy(input);
      case Format.ZLIB:
        return zlib.inflateSync(input);
      case Format.ZLIB_SCRAMBLE:
        return zlib.inflateSync(this.inbound.light(input));
      case Format.BZIP2:
        return seekBzip.decode(input);
      case Format.BZIP2_SCRAMBLE:
        return seekBzip.decode(this.inbound.light(input));
    }
  }

  private decipherTagged(input: Buffer): Buffer {
    const format = input[0];
    const body = input.subarray(1);
    // An unknown tag is read as plain text rather than refused.
    if (format === Format.DYNAMIC || !isFormat(format)) return Buffer.from(body);
    return this.decipher(format, body);
  }
}

/** Checks the size here because scrambling a frame that is never sent would desync the codec. */
function compress(input: Buffer): Buffer {
  const body = zlib.deflateSync(input);
  if (body.length <= MAX_BODY_BYTES) return body;
  throw new Error(`Too large to send: ${body.length} bytes compressed, limit ${MAX_BODY_BYTES}`);
}

function isFormat(value: number): value is Format {
  return Object.values<number>(Format).includes(value);
}
