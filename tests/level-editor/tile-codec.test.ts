import { expect, it } from 'vitest';
import {
  decodeTile,
  encodeTile,
  TILE_COUNT,
  tileAtSourcePixel,
  tileSourceX,
  tileSourceY,
} from '../../src/features/level-editor/level/tile-codec';

const allTiles = Array.from({ length: TILE_COUNT }, (_, tile) => tile);

it('encodes every tile index to two characters that decode to the same index', () => {
  for (const tile of allTiles) {
    const [high, low] = encodeTile(tile);
    expect(decodeTile(high, low)).toBe(tile);
  }
});

it.each([
  [0, 'AA'],
  [63, 'A/'],
  [64, 'BA'],
  [4095, '//'],
  [-1, '  '],
])('encodes tile %i as "%s"', (tile, text) => {
  expect(encodeTile(tile)).toBe(text);
});

it.each([
  { tile: 0, x: 0, y: 0 },
  { tile: 15, x: 240, y: 0 },
  { tile: 16, x: 0, y: 16 },
  { tile: 511, x: 240, y: 496 },
  { tile: 512, x: 256, y: 0 },
  { tile: 4095, x: 2032, y: 496 },
])('finds tile $tile at $x,$y in the tileset image', ({ tile, x, y }) => {
  expect([tileSourceX(tile), tileSourceY(tile)]).toEqual([x, y]);
});

it('gives every tile its own place in the tileset image', () => {
  for (const tile of allTiles) {
    const [x, y] = [tileSourceX(tile), tileSourceY(tile)];
    expect(tileAtSourcePixel(x, y)).toBe(tile);
    expect(tileAtSourcePixel(x + 15, y + 15)).toBe(tile);
  }
});
