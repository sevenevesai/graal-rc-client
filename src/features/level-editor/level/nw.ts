/**
 * Reader and writer for `.nw` level files (format GLEVNW01), working on decoded Latin-1 text.
 * The format is described in `docs/level-editor.md`.
 */

import { decodeTile, encodeTile, layerIndex } from './tile-codec';
import {
  type Baddy,
  type Layer,
  type LevelData,
  LEVEL_TILES,
  createEmptyLayer,
  createEmptyLevel,
} from './types';

const HEADER = 'GLEVNW01';
export const BADDY_DIALOG_LINES = 3;
export const DEFAULT_CHEST_ITEM = 'greenrupee';
/** NPCs further out than this were deleted by moving them off the map, and are not saved. */
const DELETED_NPC_LIMIT = -900;

interface LineReader {
  /** The next line, or undefined at the end of the file. */
  next(): string | undefined;
}

type RecordReader = (fields: string[], level: LevelData, reader: LineReader) => void;

function layerAt(level: LevelData, index: number): Layer {
  while (level.layers.length <= index) level.layers.push(createEmptyLayer());
  return level.layers[index];
}

function readUntil(reader: LineReader, end: string): string[] {
  const lines: string[] = [];
  for (let line = reader.next(); line !== undefined && line !== end; line = reader.next()) {
    lines.push(line);
  }
  return lines;
}

const int = (text: string) => parseInt(text, 10);

/** `BOARD x y width layer tiles`. The width is redundant with the length of the tile text. */
const readBoard: RecordReader = (fields, level) => {
  if (fields.length !== 5) return;
  const x = int(fields[0]);
  const y = int(fields[1]);
  const tileText = fields[4];
  if (!Number.isFinite(x) || !Number.isFinite(y) || y < 0 || y >= LEVEL_TILES) return;

  const { tiles } = layerAt(level, int(fields[3]));
  const count = Math.min(Math.floor(tileText.length / 2), LEVEL_TILES - x);
  for (let i = 0; i < count; i++) {
    tiles[layerIndex(x + i, y)] = decodeTile(tileText[i * 2], tileText[i * 2 + 1]);
  }
};

const readLayerName: RecordReader = (fields, level) => {
  const index = int(fields[0]);
  if (fields.length < 2 || !Number.isFinite(index)) return;
  layerAt(level, index).name = fields.slice(1).join(' ');
};

const readLink: RecordReader = (fields, level) => {
  if (fields.length !== 7) return;
  const [dest, x, y, width, height, destx, desty] = fields;
  level.links.push({
    dest,
    x: int(x),
    y: int(y),
    width: int(width),
    height: int(height),
    destx,
    desty,
  });
};

const readChest: RecordReader = (fields, level) => {
  if (fields.length !== 4) return;
  const [x, y, item, signIndex] = fields;
  level.chests.push({ x: int(x), y: int(y), item, signIndex: int(signIndex) });
};

const readBaddy: RecordReader = (fields, level, reader) => {
  if (fields.length !== 3) return;
  const baddy: Baddy = { x: int(fields[0]), y: int(fields[1]), type: int(fields[2]), dialog: [] };
  while (baddy.dialog.length < BADDY_DIALOG_LINES) {
    const line = reader.next();
    if (line === undefined || line === 'BADDYEND') break;
    baddy.dialog.push(line);
  }
  level.baddies.push(baddy);
};

const readSign: RecordReader = (fields, level, reader) => {
  if (fields.length !== 2) return;
  const text = readUntil(reader, 'SIGNEND').join('\r\n');
  level.signs.push({ x: int(fields[0]), y: int(fields[1]), text });
};

const readNpc: RecordReader = (fields, level, reader) => {
  if (fields.length !== 3) return;
  const [image, x, y] = fields;
  const script = readUntil(reader, 'NPCEND').join('\r\n').trim();
  level.npcs.push({ image: image === '-' ? '' : image, x: int(x), y: int(y), script });
};

const RECORD_READERS = new Map<string, RecordReader>([
  ['BOARD', readBoard],
  ['LAYERNAME', readLayerName],
  ['LINK', readLink],
  ['CHEST', readChest],
  ['BADDY', readBaddy],
  ['SIGN', readSign],
  ['NPC', readNpc],
]);

/**
 * Parse a level. Blank text is a new, empty level; other text without the GLEVNW01 header throws,
 * because an empty level in its place would overwrite the file on the next save.
 */
export function parseNw(text: string): LevelData {
  if (text.trim() === '') return createEmptyLevel();

  const lines = text.split(/\r?\n/);
  if (lines[0].trim() !== HEADER) throw new Error(`Not a ${HEADER} level file`);

  let position = 0;
  const reader: LineReader = { next: () => lines[++position] };
  const level = createEmptyLevel();
  for (let line = reader.next(); line !== undefined; line = reader.next()) {
    const nameEnd = line.indexOf(' ');
    if (nameEnd < 0) continue;
    const readRecord = RECORD_READERS.get(line.slice(0, nameEnd));
    readRecord?.(line.slice(nameEnd).trim().split(' '), level, reader);
  }
  return level;
}

/** One BOARD line per run of tiles: an empty cell ends a run and is never written. */
function writeRow(out: string[], layer: Layer, layerNumber: number, y: number): void {
  let run = '';
  for (let x = 0; x <= LEVEL_TILES; x++) {
    const tile = x < LEVEL_TILES ? layer.tiles[layerIndex(x, y)] : -1;
    if (tile >= 0) {
      run += encodeTile(tile);
    } else if (run) {
      const width = run.length / 2;
      out.push(`BOARD ${x - width} ${y} ${width} ${layerNumber} ${run}`);
      run = '';
    }
  }
}

export function serializeNw(level: LevelData): string {
  const out = [HEADER];

  level.layers.forEach((layer, index) => {
    for (let y = 0; y < LEVEL_TILES; y++) writeRow(out, layer, index, y);
  });
  level.layers.forEach((layer, index) => {
    if (layer.name !== null) out.push(`LAYERNAME ${index} ${layer.name}`);
  });
  for (const { dest, x, y, width, height, destx, desty } of level.links) {
    out.push(`LINK ${dest} ${x} ${y} ${width} ${height} ${destx} ${desty}`);
  }
  for (const { x, y, text } of level.signs) {
    out.push(`SIGN ${x} ${y}`, text, 'SIGNEND');
  }
  for (const { x, y, item, signIndex } of level.chests) {
    out.push(`CHEST ${x} ${y} ${item || DEFAULT_CHEST_ITEM} ${signIndex}`);
  }
  for (const { x, y, type, dialog } of level.baddies) {
    out.push(`BADDY ${x} ${y} ${type}`);
    for (let i = 0; i < BADDY_DIALOG_LINES; i++) out.push(dialog[i] ?? '');
    out.push('BADDYEND');
  }
  for (const { image, x, y, script } of level.npcs) {
    if (x < DELETED_NPC_LIMIT || y < DELETED_NPC_LIMIT) continue;
    out.push(`NPC ${image || '-'} ${x} ${y}`, script.trim(), 'NPCEND');
  }

  return `${out.join('\n')}\n`;
}
