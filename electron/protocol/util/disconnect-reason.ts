/**
 * Tells a real disconnect message (packet 16) from a framing artifact.
 *
 * Packets end at a newline byte. An oversized or malformed directory listing can contain a stray
 * one, which splits the packet. The tail can start with byte 0x30, which decodes to id 16, and its
 * "reason" is then raw listing data. Trusting it would drop a healthy connection.
 */

/** Real reasons are one short line of text. */
export const MAX_DISCONNECT_REASON_LENGTH = 512;
const MAX_NON_TEXT_RATIO = 0.2;
/** Frames carry a 16-bit length; close to that limit the sender may have cut the data. */
const NEARLY_FULL_FRAME_BYTES = 65_000;
const HEAD_BYTES = 20;
const PREVIEW_CHARS = 60;

/** The state of the connection when a disconnect message is rejected. */
export interface FramingDiagnostics {
  readonly frameEncryptedSize: number;
  readonly frameDecryptedSize: number;
  /** Failed frames since the connection opened. One failure throws off every later frame. */
  readonly decipherErrors: number;
}

export function isPlausibleDisconnectReason(reason: string): boolean {
  if (reason.length === 0) return true;
  if (reason.length > MAX_DISCONNECT_REASON_LENGTH) return false;
  const nonText = reason.match(/[^\t\n\r\x20-\x7e]/g)?.length ?? 0;
  return nonText / reason.length <= MAX_NON_TEXT_RATIO;
}

/** One line with what is needed to find the cause of a rejected message from a log alone. */
export function describeDisconnectArtifact(reason: string, framing: FramingDiagnostics): string {
  const head = Buffer.from(reason, 'latin1').subarray(0, HEAD_BYTES).toString('hex');
  const preview = reason.slice(0, PREVIEW_CHARS).replace(/[^\x20-\x7e]/g, '.');
  return [
    `len=${reason.length}`,
    `head=0x${head}`,
    `preview="${preview}"`,
    `frame=${framing.frameEncryptedSize}->${framing.frameDecryptedSize}B`,
    `decipherErrs=${framing.decipherErrors}`,
    `likelyCause=${likelyCause(framing)}`,
  ].join(' ');
}

function likelyCause(framing: FramingDiagnostics): string {
  if (framing.decipherErrors > 0) return 'decipher-desync';
  if (framing.frameEncryptedSize >= NEARLY_FULL_FRAME_BYTES) return 'frame-size-overflow';
  return 'internal-0x0A-in-payload';
}

/** A reason fit for display: without the encoded bytes some servers put before the text. */
export function cleanDisconnectReason(reason: string): string {
  const start = reason.search(/[A-Z][a-z]+/);
  return printableText(start > 0 ? reason.slice(start) : reason);
}

/** Replaces runs of control characters and white space with single spaces. */
export function printableText(text: string): string {
  return text
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
