/**
 * Predefined tile objects, stored on the server as `tileobjects/objects<Category>.txt`:
 *
 *   OBJECT <width> <height> <name>
 *   <tiles, encoded like the BOARD lines of a level>
 *   OBJECTEND
 */

import type { Brush } from './brush';
import { decodeTile } from './tile-codec';

export interface PredefinedObject extends Brush {
  name: string;
}

export interface ObjectCategory {
  name: string;
  objects: PredefinedObject[];
}

const OBJECT_FILE_NAME = /^objects(.+)\.txt$/i;

/** `Trees` for `objectsTrees.txt`, or null when the file does not hold tile objects. */
export function categoryFromFileName(fileName: string): string | null {
  return OBJECT_FILE_NAME.exec(fileName)?.[1] ?? null;
}

export function parseObjectFile(text: string): PredefinedObject[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const objects: PredefinedObject[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('OBJECT ')) continue;
    const [, widthText, heightText, ...nameParts] = lines[i].split(/\s+/);
    const width = parseInt(widthText, 10);
    const height = parseInt(heightText, 10);
    if (nameParts.length === 0 || !(width > 0) || !(height > 0)) continue;

    let tileText = '';
    while (++i < lines.length && lines[i] !== 'OBJECTEND') tileText += lines[i];
    const count = width * height;
    if (tileText.length < count * 2) continue;

    const tiles = Int16Array.from({ length: count }, (_, tile) =>
      decodeTile(tileText[tile * 2], tileText[tile * 2 + 1]),
    );
    objects.push({ name: nameParts.join(' '), width, height, tiles });
  }
  return objects;
}
