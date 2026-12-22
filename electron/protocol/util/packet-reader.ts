import { CommaTextConverter } from './comma-text';

/** Added to every encoded byte so that values stay clear of the newline that ends a packet. */
const BYTE_OFFSET = 0x20;
/** Stands for a newline in script text, which runs to the end of a packet. */
const SCRIPT_NEWLINE = /\xa7/g;

const commaText = new CommaTextConverter();

/**
 * Reads encoded integers and Latin-1 strings from one packet.
 *
 * Reading past the end throws a `RangeError`. Some packets arrive cut short or have a structure
 * that is not fully known; `PacketReader.tolerant` reads those, taking missing bytes as zero and
 * shortening strings to what is there.
 */
export class PacketReader {
  private position = 0;

  constructor(
    private readonly buffer: Buffer,
    private readonly allowsTruncation = false,
  ) {}

  static tolerant(buffer: Buffer): PacketReader {
    return new PacketReader(buffer, true);
  }

  available(): boolean {
    return this.position < this.buffer.length;
  }

  remaining(): number {
    return this.buffer.length - this.position;
  }

  getPosition(): number {
    return this.position;
  }

  /** The next `length` bytes, or everything left. The result shares memory with the packet. */
  read(length = this.remaining()): Buffer {
    const start = this.position;
    this.advance(length);
    return this.buffer.subarray(start, this.position);
  }

  skip(count: number): void {
    this.advance(count);
  }

  /** The next encoded byte, without consuming it. */
  peekInt8(): number {
    if (!this.available()) {
      if (this.allowsTruncation) return 0;
      throw this.truncated(1);
    }
    return (this.buffer[this.position] - BYTE_OFFSET) & 0xff;
  }

  readInt8(): number {
    const value = this.peekInt8();
    this.advance(1);
    return value;
  }

  readInt16(): number {
    return this.readBase128(2);
  }

  readInt24(): number {
    return this.readBase128(3);
  }

  readInt32(): number {
    return this.readBase128(4);
  }

  readInt40(): number {
    return this.readBase128(5);
  }

  readString(length?: number): string {
    return this.read(length).toString('latin1');
  }

  readLength8String(): string {
    return this.readString(this.readInt8());
  }

  readLength8Buffer(): Buffer {
    return this.read(this.readInt8());
  }

  /** CommaText up to the end of the packet, as lines separated by `\r\n`. */
  readCommaText(): string {
    return commaText.convertToString(this.readString());
  }

  /** Script text up to the end of the packet. */
  readScriptText(): string {
    return this.readString().replace(SCRIPT_NEWLINE, '\r\n');
  }

  /** Big-endian, 7 bits per byte. Multiplies because five bytes hold more than 32 bits. */
  private readBase128(byteCount: number): number {
    let value = 0;
    for (let i = 0; i < byteCount; i++) value = value * 128 + this.readInt8();
    return value;
  }

  private advance(count: number): void {
    if (count > this.remaining() && !this.allowsTruncation) throw this.truncated(count);
    this.position = Math.min(this.position + count, this.buffer.length);
  }

  private truncated(count: number): RangeError {
    return new RangeError(
      `Packet ended early: ${count} byte(s) needed at offset ${this.position}, ` +
        `${this.remaining()} left`,
    );
  }
}
