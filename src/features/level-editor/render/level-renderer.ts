import type { Brush } from '../level/brush';
import { cellOrigin, forEachCoveredCell, type CellMap, type StitchedCell } from '../level/cells';
import { isSameEntity, type EntityRef } from '../level/entities';
import { tileSourceX, tileSourceY } from '../level/tile-codec';
import { normalizeRect, type TileRect } from '../level/tile-rect';
import { LEVEL_PX, LEVEL_TILES, TILE_PX } from '../level/types';
import { entitiesInDrawOrder, type EntityVisibility, type LevelImages } from './entity-geometry';
import { drawEntity, type ViewTransform } from './entity-render';

export interface EntitySelection {
  cellKey: string;
  ref: EntityRef;
}

/** Everything the level canvas shows, apart from the camera. */
export interface LevelScene {
  cells: CellMap;
  focusedKey: string;
  images: LevelImages;
  visibility: EntityVisibility;
  showGrid: boolean;
  selection: EntitySelection | null;
  /** Tiles of the focused cell being copied into the brush. */
  region: TileRect | null;
  /** The brush under the cursor, positioned in world tiles. */
  brushPreview: { brush: Brush; isErasing: boolean; x: number; y: number } | null;
}

const MIN_GRID_ZOOM = 0.5;
const MIN_ERROR_LABEL_PX = 60;
const CHECKER_PX = 16;

export function renderScene(
  context: CanvasRenderingContext2D,
  scene: LevelScene,
  camera: ViewTransform,
): void {
  const { width, height } = context.canvas;
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#0f172a';
  context.fillRect(0, 0, width, height);

  for (const cell of scene.cells.values()) {
    const view = cellView(cell, camera);
    const size = LEVEL_PX * camera.zoom;
    const isOffscreen = view.x + size < 0 || view.y + size < 0 || view.x > width || view.y > height;
    if (!isOffscreen) drawCell(context, scene, cell, view);
  }

  const focused = scene.cells.get(scene.focusedKey);
  if (scene.region && focused) drawRegion(context, scene.region, cellView(focused, camera));
  if (scene.brushPreview) drawBrushPreview(context, scene, scene.brushPreview, camera);
}

function cellView(cell: StitchedCell, { x, y, zoom }: ViewTransform): ViewTransform {
  const origin = cellOrigin(cell);
  return { x: x + origin.x * zoom, y: y + origin.y * zoom, zoom };
}

function drawCell(
  context: CanvasRenderingContext2D,
  scene: LevelScene,
  cell: StitchedCell,
  view: ViewTransform,
): void {
  const size = LEVEL_PX * view.zoom;
  if (cell.loadError === null) {
    drawCheckerboard(context, view);
    drawLayers(context, cell, view);
    drawEntities(context, cell, view, scene);
    if (scene.showGrid && view.zoom >= MIN_GRID_ZOOM) drawGrid(context, view);
  } else {
    context.fillStyle = 'rgba(127, 29, 29, 0.3)';
    context.fillRect(view.x, view.y, size, size);
  }

  const isFocused = cell.key === scene.focusedKey;
  context.strokeStyle = isFocused ? 'rgba(34, 197, 94, 0.7)' : 'rgba(148, 163, 184, 0.4)';
  context.lineWidth = isFocused ? 2 : 1;
  context.strokeRect(view.x + 0.5, view.y + 0.5, size, size);

  if (cell.loadError !== null && size > MIN_ERROR_LABEL_PX) {
    context.fillStyle = '#64748b';
    context.font = '11px system-ui';
    context.fillText(cell.loadError, view.x + 6, view.y + 16);
  }
}

function drawCheckerboard(context: CanvasRenderingContext2D, { x, y, zoom }: ViewTransform): void {
  context.fillStyle = '#1e293b';
  context.fillRect(x, y, LEVEL_PX * zoom, LEVEL_PX * zoom);
  context.fillStyle = '#243044';
  const square = CHECKER_PX * zoom;
  const step = CHECKER_PX * 2;
  for (let row = 0; row < LEVEL_PX; row += step) {
    for (let column = (row / step) % 2 === 0 ? 0 : step; column < LEVEL_PX; column += step * 2) {
      context.fillRect(x + column * zoom, y + row * zoom, square, square);
    }
  }
}

export function drawLayers(
  context: CanvasRenderingContext2D,
  cell: StitchedCell,
  { x, y, zoom }: ViewTransform,
): void {
  cell.level.layers.forEach((layer, index) => {
    const canvas = cell.layerCanvases[index];
    if (!layer.visible || !canvas) return;
    context.globalAlpha = layer.alpha;
    context.drawImage(canvas, x, y, LEVEL_PX * zoom, LEVEL_PX * zoom);
  });
  context.globalAlpha = 1;
}

export function drawEntities(
  context: CanvasRenderingContext2D,
  cell: StitchedCell,
  view: ViewTransform,
  scene: Pick<LevelScene, 'images' | 'visibility' | 'selection'>,
): void {
  const { images, visibility, selection } = scene;
  const selected = selection?.cellKey === cell.key ? selection.ref : null;
  context.save();
  context.beginPath();
  context.rect(view.x, view.y, LEVEL_PX * view.zoom, LEVEL_PX * view.zoom);
  context.clip();
  for (const ref of entitiesInDrawOrder(cell.level, visibility)) {
    const isSelected = selected !== null && isSameEntity(selected, ref);
    drawEntity(context, cell.level, ref, images, view, isSelected);
  }
  context.restore();
}

function drawGrid(context: CanvasRenderingContext2D, { x, y, zoom }: ViewTransform): void {
  const size = LEVEL_PX * zoom;
  context.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  context.lineWidth = 1;
  context.beginPath();
  for (let i = 0; i <= LEVEL_TILES; i++) {
    const offset = i * TILE_PX * zoom + 0.5;
    context.moveTo(x + offset, y);
    context.lineTo(x + offset, y + size);
    context.moveTo(x, y + offset);
    context.lineTo(x + size, y + offset);
  }
  context.stroke();
}

function drawRegion(
  context: CanvasRenderingContext2D,
  region: TileRect,
  view: ViewTransform,
): void {
  const rect = normalizeRect(region);
  const tileSize = TILE_PX * view.zoom;
  const x = view.x + rect.x * tileSize;
  const y = view.y + rect.y * tileSize;
  const width = rect.width * tileSize;
  const height = rect.height * tileSize;
  context.save();
  context.fillStyle = 'rgba(34, 197, 94, 0.12)';
  context.fillRect(x, y, width, height);
  context.setLineDash([5, 4]);
  context.strokeStyle = '#22c55e';
  context.lineWidth = 1.5;
  context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  context.restore();
}

function drawBrushPreview(
  context: CanvasRenderingContext2D,
  scene: LevelScene,
  preview: NonNullable<LevelScene['brushPreview']>,
  camera: ViewTransform,
): void {
  const { brush, isErasing } = preview;
  const tileSize = TILE_PX * camera.zoom;
  const area = { x: preview.x, y: preview.y, width: brush.width, height: brush.height };
  context.save();
  context.globalAlpha = isErasing ? 0.3 : 0.45;
  context.fillStyle = 'rgba(239, 68, 68, 0.5)';

  forEachCoveredCell(scene.cells, area, (cell, covered) => {
    const view = cellView(cell, camera);
    for (let y = covered.top; y < covered.bottom; y++) {
      for (let x = covered.left; x < covered.right; x++) {
        const left = view.x + x * tileSize;
        const top = view.y + y * tileSize;
        if (isErasing) {
          context.fillRect(left, top, tileSize, tileSize);
          continue;
        }
        const tile = brush.tiles[(y - covered.areaY) * brush.width + (x - covered.areaX)];
        if (tile < 0 || !cell.tileset) continue;
        context.drawImage(
          cell.tileset,
          tileSourceX(tile),
          tileSourceY(tile),
          TILE_PX,
          TILE_PX,
          left,
          top,
          tileSize,
          tileSize,
        );
      }
    }
  });
  context.restore();
}
