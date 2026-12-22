import { CommaTextConverter } from './comma-text';

const BYTE_OFFSET = 0x20;
const PACKET_END = 0x0a;
const SCRIPT_NEWLINE = '\xa7';
/** A length prefix is one encoded byte, and 255 minus the offset is 223. */
export const MAX_LENGTH8 = 0xff - BYTE_OFFSET;

const commaText = new CommaTextConverter();

/** Builds the payload of one packet from encoded integers and Latin-1 strings. */
export class PacketWriter {
  private readonly chunks: Buffer[] = [];

  getBytes(): Buffer {
    return Buffer.concat(this.chunks);
  }

  writeBytes(bytes: Buffer): void {
    this.chunks.push(bytes);
  }

  writeInt8(value: number): void {
    this.chunks.push(Buffer.from([((value & 0xff) + BYTE_OFFSET) & 0xff]));
  }

  writeInt16(value: number): void {
    this.writeBase128(value, 2);
  }

  writeInt24(value: number): void {
    this.writeBase128(value, 3);
  }

  writeInt32(value: number): void {
    this.writeBase128(value, 4);
  }

  writeInt40(value: number): void {
    this.writeBase128(value, 5);
  }

  writeString(text: string): void {
    this.chunks.push(Buffer.from(text, 'latin1'));
  }

  /** Text beyond 223 characters is cut off, because the length prefix cannot express more. */
  writeLength8String(text: string): void {
    const value = text.slice(0, MAX_LENGTH8);
    this.writeInt8(value.length);
    this.writeString(value);
  }

  writeCommaText(text: string): void {
    this.writeString(commaText.convertToCommaText(text));
  }

  /** Script text up to the end of the packet: a newline byte would end the packet early. */
  writeScriptText(text: string): void {
    this.writeString(text.replace(/\r/g, '').replace(/\n/g, SCRIPT_NEWLINE));
  }

  /** Big-endian, 7 bits per byte except the first, which holds whatever is left. */
  private writeBase128(value: number, byteCount: number): void {
    for (let i = byteCount - 1; i > 0; i--) {
      const shifted = value >>> (7 * i);
      this.writeInt8(i === byteCount - 1 ? shifted : shifted & 0x7f);
    }
    this.writeInt8(value & 0x7f);
  }
}

export type WritePayload = (packet: PacketWriter) => void;

/** One game packet: `[id][payload]\n`. */
export function buildPacket(id: number, writePayload?: WritePayload): Buffer {
  const packet = new PacketWriter();
  packet.writeInt8(id);
  writePayload?.(packet);
  packet.writeBytes(Buffer.from([PACKET_END]));
  return packet.getBytes();
}
