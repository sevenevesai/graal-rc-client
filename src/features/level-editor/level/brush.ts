import { layerIndex, tileAtSourcePixel } from './tile-codec';
import { normalizeRect, type TileRect } from './tile-rect';
import { LEVEL_TILES, TILE_PX, TILES_PER_LAYER } from './types';

/** A rectangular stamp of tiles. */
export interface Brush {
  width: number;
  height: number;
  /** Row-major tile indices, length width * height. */
  tiles: Int16Array;
}

export function singleTileBrush(tile: number): Brush {
  return { width: 1, height: 1, tiles: Int16Array.of(tile) };
}

function brushFrom(rect: TileRect, tileAt: (x: number, y: number) => number): Brush {
  const { x, y, width, height } = normalizeRect(rect);
  const tiles = new Int16Array(width * height);
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) tiles[dy * width + dx] = tileAt(x + dx, y + dy);
  }
  return { width, height, tiles };
}

/** `rect` is in layer tiles and must lie inside the level. */
export function brushFromLayer(tiles: Int16Array, rect: TileRect): Brush {
  return brushFrom(rect, (x, y) => tiles[layerIndex(x, y)]);
}

/** `rect` is in tileset columns and rows. */
export function brushFromTileset(rect: TileRect): Brush {
  return brushFrom(rect, (x, y) => tileAtSourcePixel(x * TILE_PX, y * TILE_PX));
}

export function flipBrush({ width, height, tiles }: Brush, axis: 'horizontal' | 'vertical'): Brush {
  const flipped = new Int16Array(tiles.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sourceX = axis === 'horizontal' ? width - 1 - x : x;
      const sourceY = axis === 'vertical' ? height - 1 - y : y;
      flipped[y * width + x] = tiles[sourceY * width + sourceX];
    }
  }
  return { width, height, tiles: flipped };
}

/** True when filling from `seed` would replace every tile with itself. */
export function isNoOpFill(tiles: Int16Array, seed: number, brush: Brush): boolean {
  return brush.tiles.length === 1 && brush.tiles[0] === tiles[seed];
}

/**
 * Replace the area of equal tiles around `seed` with the brush, repeated from the level origin.
 * Uses a stack instead of recursion: a full layer is 4096 deep and would overflow the call stack.
 */
export function floodFill(
  tiles: Int16Array,
  seed: number,
  brush: Brush,
  onTile: (x: number, y: number, tile: number) => void,
): void {
  const replaced = tiles[seed];
  // A brush can contain the tile it replaces, so filled cells need tracking of their own.
  const visited = new Uint8Array(TILES_PER_LAYER);
  const pending = [seed];
  for (let index = pending.pop(); index !== undefined; index = pending.pop()) {
    if (visited[index] || tiles[index] !== replaced) continue;
    visited[index] = 1;
    const x = index % LEVEL_TILES;
    const y = Math.floor(index / LEVEL_TILES);
    const tile = brush.tiles[(y % brush.height) * brush.width + (x % brush.width)];
    tiles[index] = tile;
    onTile(x, y, tile);
    if (x > 0) pending.push(index - 1);
    if (x < LEVEL_TILES - 1) pending.push(index + 1);
    if (y > 0) pending.push(index - LEVEL_TILES);
    if (y < LEVEL_TILES - 1) pending.push(index + LEVEL_TILES);
  }
}
