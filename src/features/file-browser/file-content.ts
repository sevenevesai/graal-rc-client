/*
 * File contents cross IPC as base64. Text is decoded as Latin-1, one character per byte, so a
 * file in any encoding is saved back with its untouched bytes intact.
 */

/** `String.fromCharCode` takes its input as arguments, whose number the engine limits. */
const CHUNK_BYTES = 0x8000;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES));
  }
  return btoa(binary);
}

export function decodeText(base64: string): string {
  return atob(base64);
}

/** Throws when the text has a character that does not fit in one byte. */
export function encodeText(text: string): string {
  const unsupported = [...text].find((char) => char > '\u00ff');
  if (unsupported) throw new Error(`Files are Latin-1 text and cannot store "${unsupported}"`);
  return btoa(text);
}
