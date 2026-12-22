import { cellOrigin, type GridPosition } from '../level/cells';
import { clamp } from '../level/tile-rect';
import { LEVEL_PX, TILE_PX } from '../level/types';
import type { ViewTransform } from './entity-render';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
const MARGIN_PX = 16;

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

/**
 * Position and scale of the map on the canvas. It is changed in place rather than kept in React
 * state, so that panning only redraws the canvas.
 */
export class Camera implements ViewTransform {
  /** Canvas position of the world origin. */
  x = MARGIN_PX;
  y = MARGIN_PX;
  zoom = 1;

  /** World pixel at a canvas position. */
  toWorld(point: Point): Point {
    return { x: (point.x - this.x) / this.zoom, y: (point.y - this.y) / this.zoom };
  }

  /** World tile at a canvas position. */
  toWorldTile(point: Point): Point {
    const world = this.toWorld(point);
    return { x: Math.floor(world.x / TILE_PX), y: Math.floor(world.y / TILE_PX) };
  }

  moveToOrigin(): void {
    this.x = MARGIN_PX;
    this.y = MARGIN_PX;
  }

  reset(): void {
    this.moveToOrigin();
    this.zoom = 1;
  }

  zoomBy(factor: number): void {
    this.zoom = clamp(this.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  }

  /** Zoom while the world pixel at `point` stays in place. */
  zoomAround(point: Point, factor: number): void {
    const world = this.toWorld(point);
    this.zoomBy(factor);
    this.x = point.x - world.x * this.zoom;
    this.y = point.y - world.y * this.zoom;
  }

  centerOn(cell: GridPosition, canvas: Size): void {
    const origin = cellOrigin(cell);
    this.x = canvas.width / 2 - (origin.x + LEVEL_PX / 2) * this.zoom;
    this.y = canvas.height / 2 - (origin.y + LEVEL_PX / 2) * this.zoom;
  }

  /** Grid positions that are at least partly on the canvas. All bounds are inclusive. */
  visibleGrid(canvas: Size): { left: number; top: number; right: number; bottom: number } {
    const topLeft = this.toWorld({ x: 0, y: 0 });
    const bottomRight = this.toWorld({ x: canvas.width, y: canvas.height });
    return {
      left: Math.floor(topLeft.x / LEVEL_PX),
      top: Math.floor(topLeft.y / LEVEL_PX),
      right: Math.floor(bottomRight.x / LEVEL_PX),
      bottom: Math.floor(bottomRight.y / LEVEL_PX),
    };
  }
}
