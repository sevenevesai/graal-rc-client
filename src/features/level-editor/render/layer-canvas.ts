/**
 * Each layer of a cell is kept rendered on an offscreen canvas, so drawing the map costs one image
 * per layer and an edit redraws only the tiles it changed.
 */

import type { StitchedCell } from '../level/cells';
import { layerIndex, tileSourceX, tileSourceY } from '../level/tile-codec';
import { LEVEL_PX, LEVEL_TILES, TILE_PX } from '../level/types';

function layerContext(cell: StitchedCell, layer: number): CanvasRenderingContext2D | null {
  const canvases = cell.layerCanvases;
  while (canvases.length < cell.level.layers.length) {
    const canvas = document.createElement('canvas');
    canvas.width = LEVEL_PX;
    canvas.height = LEVEL_PX;
    canvases.push(canvas);
  }
  return canvases[layer]?.getContext('2d') ?? null;
}

function drawTile(
  context: CanvasRenderingContext2D,
  tileset: CanvasImageSource,
  tile: number,
  x: number,
  y: number,
): void {
  context.drawImage(
    tileset,
    tileSourceX(tile),
    tileSourceY(tile),
    TILE_PX,
    TILE_PX,
    x * TILE_PX,
    y * TILE_PX,
    TILE_PX,
    TILE_PX,
  );
}

export function redrawLayer(cell: StitchedCell, layer: number): void {
  const context = layerContext(cell, layer);
  if (!context) return;
  context.clearRect(0, 0, LEVEL_PX, LEVEL_PX);
  if (!cell.tileset) return;
  context.imageSmoothingEnabled = false;
  const { tiles } = cell.level.layers[layer];
  for (let y = 0; y < LEVEL_TILES; y++) {
    for (let x = 0; x < LEVEL_TILES; x++) {
      const tile = tiles[layerIndex(x, y)];
      if (tile >= 0) drawTile(context, cell.tileset, tile, x, y);
    }
  }
}

export function redrawAllLayers(cell: StitchedCell): void {
  for (let layer = 0; layer < cell.level.layers.length; layer++) redrawLayer(cell, layer);
}

/** Draw one changed tile. The cell's tile array must already hold the new value. */
export function redrawTile(cell: StitchedCell, layer: number, x: number, y: number): void {
  const context = layerContext(cell, layer);
  if (!context) return;
  context.clearRect(x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
  const tile = cell.level.layers[layer].tiles[layerIndex(x, y)];
  if (tile < 0 || !cell.tileset) return;
  context.imageSmoothingEnabled = false;
  drawTile(context, cell.tileset, tile, x, y);
}
