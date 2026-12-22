import { parseNw, serializeNw } from './nw';
import type { LevelData } from './types';

/** Level files travel over IPC as base64 of their Latin-1 bytes, which is what atob/btoa use. */
export function decodeLevel(base64: string): LevelData {
  return parseNw(atob(base64));
}

export function encodeLevel(level: LevelData): string {
  const text = serializeNw(level);
  const unsupported = [...text].find((char) => char > '\u00ff');
  if (unsupported) {
    throw new Error(`The level format is Latin-1 and cannot store the character "${unsupported}"`);
  }
  return btoa(text);
}
