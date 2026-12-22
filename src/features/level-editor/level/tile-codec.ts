import { LEVEL_TILES, TILE_PX } from './types';

/**
 * Tile indices are 12-bit. The tileset image holds them in eight side-by-side banks of
 * 16 x 32 tiles, so index 512 starts at the top of the second bank. The formulas below are exact
 * inverses of each other and of the file encoding: a change to one corrupts saved levels.
 */
export const TILE_COUNT = 4096;
export const TILESET_WIDTH_PX = 2048;
export const TILESET_HEIGHT_PX = 512;
export const TILESET_COLUMNS = TILESET_WIDTH_PX / TILE_PX;
export const TILESET_ROWS = TILESET_HEIGHT_PX / TILE_PX;

const BANK_COLUMNS = 16;
const TILES_PER_BANK = BANK_COLUMNS * TILESET_ROWS;
const BANK_WIDTH_PX = BANK_COLUMNS * TILE_PX;

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Left edge of a tile in the tileset image. Separate from the top edge to avoid an allocation. */
export function tileSourceX(tile: number): number {
  return (tile % BANK_COLUMNS) * TILE_PX + Math.floor(tile / TILES_PER_BANK) * BANK_WIDTH_PX;
}

/** Top edge of a tile in the tileset image. */
export function tileSourceY(tile: number): number {
  return (Math.floor(tile / BANK_COLUMNS) * TILE_PX) % TILESET_HEIGHT_PX;
}

/** Index of the tile that covers a tileset pixel. */
export function tileAtSourcePixel(px: number, py: number): number {
  const column = Math.floor(px / TILE_PX) % BANK_COLUMNS;
  const row = Math.floor(py / TILE_PX) % TILESET_ROWS;
  return Math.floor(px / BANK_WIDTH_PX) * TILES_PER_BANK + row * BANK_COLUMNS + column;
}

export function decodeTile(high: string, low: string): number {
  return BASE64_ALPHABET.indexOf(high) * 64 + BASE64_ALPHABET.indexOf(low);
}

/** Two base64 characters, or two spaces for an empty cell. */
export function encodeTile(tile: number): string {
  if (tile < 0) return '  ';
  if (tile >= TILE_COUNT) return 'AA';
  return BASE64_ALPHABET[Math.floor(tile / 64)] + BASE64_ALPHABET[tile % 64];
}

/** Position of a tile in `Layer.tiles`. */
export function layerIndex(x: number, y: number): number {
  return y * LEVEL_TILES + x;
}
