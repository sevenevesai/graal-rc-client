const MASK_MULTIPLIER = 0x08088405;
const INITIAL_MASK = 0x04a80b38;
const BYTES_PER_ROUND = 4;
/** Compressed bodies: only the first 16 bytes are scrambled. */
const LIGHT_ROUNDS = 4;
/** Uncompressed bodies: the first 48 bytes are scrambled. */
const HEAVY_ROUNDS = 12;

/**
 * XOR stream cipher. The mask carries over from one call to the next, so both ends stay in step
 * only when every frame passes through, in order.
 */
export class Scrambler {
  private mask = INITIAL_MASK;

  constructor(private readonly seed: number) {}

  light(content: Buffer): Buffer {
    return this.scramble(content, LIGHT_ROUNDS);
  }

  heavy(content: Buffer): Buffer {
    return this.scramble(content, HEAVY_ROUNDS);
  }

  private scramble(content: Buffer, rounds: number): Buffer {
    const output = Buffer.from(content);
    const end = Math.min(content.length, rounds * BYTES_PER_ROUND);
    for (let offset = 0; offset < end; offset++) {
      const byteInRound = offset % BYTES_PER_ROUND;
      if (byteInRound === 0) {
        this.mask = (Math.imul(this.mask, MASK_MULTIPLIER) + this.seed) | 0;
      }
      output[offset] ^= (this.mask >>> (8 * byteInRound)) & 0xff;
    }
    return output;
  }
}
