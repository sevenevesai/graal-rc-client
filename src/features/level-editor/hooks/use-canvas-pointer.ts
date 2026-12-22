import { useRef, useState } from 'react';
import {
  cellOrigin,
  editableCellAt,
  findCellAt,
  levelFolder,
  joinPath,
  worldTileToCell,
  type StitchedCell,
} from '../level/cells';
import { entityAt, type EntityRef } from '../level/entities';
import { clamp, type TileRect } from '../level/tile-rect';
import { LEVEL_TILES } from '../level/types';
import type { Camera } from '../render/camera';
import { findEntityAt, type EntityVisibility } from '../render/entity-geometry';
import type { ImageCache } from '../render/image-cache';
import type { CellStore } from './cell-store';
import type { useEntityEditing } from './use-entity-editing';
import type { useTileEditing } from './use-tile-editing';

const ZOOM_STEP = 1.2;

const LEFT_BUTTON = 0;
const MIDDLE_BUTTON = 1;
const RIGHT_BUTTON = 2;

interface TilePosition {
  x: number;
  y: number;
}

function isSameTile(a: TilePosition, b: TilePosition): boolean {
  return a.x === b.x && a.y === b.y;
}

/** What the pressed pointer is doing. All tile positions are world tiles unless noted. */
type Gesture =
  | { kind: 'pan'; grabX: number; grabY: number }
  | { kind: 'stroke'; isErasing: boolean; last: TilePosition; recorded: Set<StitchedCell> }
  | {
      kind: 'move entity';
      cell: StitchedCell;
      ref: EntityRef;
      /** From the grabbed tile to the entity's position in its cell. */
      offset: TilePosition;
      last: TilePosition;
      hasMoved: boolean;
    }
  /** `rect` is in tiles of the cell. */
  | { kind: 'copy region'; cell: StitchedCell; rect: TileRect };

interface CanvasPointerOptions {
  store: CellStore;
  images: ImageCache;
  camera: Camera;
  visibility: EntityVisibility;
  tiles: ReturnType<typeof useTileEditing>;
  entities: ReturnType<typeof useEntityEditing>;
  commitEdit: (cell?: StitchedCell) => void;
  redraw: () => void;
  onZoom: () => void;
  onFollowLink?: (levelPath: string) => void;
}

/**
 * Pointer input on the level canvas. Left selects and moves entities or copies tiles into the
 * brush, right applies the current tool or duplicates an entity, middle pans.
 */
export function useCanvasPointer(options: CanvasPointerOptions) {
  const { store, images, camera, visibility, tiles, entities } = options;
  const { commitEdit, redraw, onZoom, onFollowLink } = options;
  const gestureRef = useRef<Gesture | null>(null);
  const [region, setRegion] = useState<TileRect | null>(null);
  const [cursorTile, setCursorTile] = useState<TilePosition | null>(null);

  const canvasPoint = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };
  const tileAt = (event: React.MouseEvent<HTMLCanvasElement>) =>
    camera.toWorldTile(canvasPoint(event));

  const cellUnder = (tile: TilePosition) => {
    const { gridX, gridY } = worldTileToCell(tile.x, tile.y);
    return findCellAt(store.cells, gridX, gridY);
  };

  const entityUnder = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const cell = cellUnder(tileAt(event));
    if (!cell || cell.loadError !== null) return null;
    const world = camera.toWorld(canvasPoint(event));
    const origin = cellOrigin(cell);
    const x = world.x - origin.x;
    const y = world.y - origin.y;
    const ref = findEntityAt(cell.level, x, y, visibility, images.images);
    return ref && { cell, ref };
  };

  const begin = (event: React.PointerEvent<HTMLCanvasElement>, gesture: Gesture) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = gesture;
  };

  const beginPan = (event: React.PointerEvent<HTMLCanvasElement>) =>
    begin(event, {
      kind: 'pan',
      grabX: event.clientX - camera.x,
      grabY: event.clientY - camera.y,
    });

  const beginEntityMove = (
    event: React.PointerEvent<HTMLCanvasElement>,
    cell: StitchedCell,
    ref: EntityRef,
  ) => {
    const entity = entityAt(cell.level, ref);
    if (!entity) return;
    const tile = tileAt(event);
    const offset = { x: entity.x - tile.x, y: entity.y - tile.y };
    begin(event, { kind: 'move entity', cell, ref, offset, last: tile, hasMoved: false });
  };

  const onLeftButton = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const tile = tileAt(event);
    if (event.altKey) {
      tiles.pickTile(tile.x, tile.y);
      return;
    }
    const hit = entityUnder(event);
    if (hit) {
      entities.select(hit.cell, hit.ref);
      store.focus(hit.cell.key);
      beginEntityMove(event, hit.cell, hit.ref);
      return;
    }
    entities.clearSelection();
    const cell = cellUnder(tile);
    if (!cell) return;
    store.focus(cell.key);
    if (cell.loadError !== null) return;
    const { tileX, tileY } = worldTileToCell(tile.x, tile.y);
    const rect = { x0: tileX, y0: tileY, x1: tileX, y1: tileY };
    setRegion(rect);
    begin(event, { kind: 'copy region', cell, rect });
  };

  const onRightButton = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = entityUnder(event);
    if (hit) {
      beginEntityMove(event, hit.cell, entities.duplicate(hit.cell, hit.ref));
      return;
    }
    const tile = tileAt(event);
    if (!editableCellAt(store.cells, tile.x, tile.y)) {
      beginPan(event);
    } else if (tiles.tool === 'fill') {
      tiles.fill(tile.x, tile.y);
    } else {
      const isErasing = tiles.tool === 'erase';
      const recorded = new Set<StitchedCell>();
      begin(event, { kind: 'stroke', isErasing, last: tile, recorded });
      tiles.stamp(tile.x, tile.y, isErasing, recorded);
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button === MIDDLE_BUTTON) beginPan(event);
    else if (event.button === RIGHT_BUTTON) onRightButton(event);
    else if (event.button === LEFT_BUTTON) onLeftButton(event);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current;
    if (gesture?.kind === 'pan') {
      camera.x = event.clientX - gesture.grabX;
      camera.y = event.clientY - gesture.grabY;
      redraw();
      return;
    }

    const tile = tileAt(event);
    if (gesture?.kind === 'move entity') {
      // An entity can lie outside the level. Only a real drag may pull it inside, not a click.
      if (isSameTile(gesture.last, tile)) return;
      const { cell, ref, offset } = gesture;
      const x = clamp(tile.x + offset.x, 0, LEVEL_TILES - 1);
      const y = clamp(tile.y + offset.y, 0, LEVEL_TILES - 1);
      entities.move(cell, ref, x, y);
      gesture.last = tile;
      gesture.hasMoved = true;
      return;
    }
    if (gesture?.kind === 'copy region') {
      const { cell, rect } = gesture;
      const x1 = clamp(tile.x - cell.gridX * LEVEL_TILES, 0, LEVEL_TILES - 1);
      const y1 = clamp(tile.y - cell.gridY * LEVEL_TILES, 0, LEVEL_TILES - 1);
      if (rect.x1 === x1 && rect.y1 === y1) return;
      gesture.rect = { ...rect, x1, y1 };
      setRegion(gesture.rect);
      return;
    }

    if (gesture?.kind === 'stroke' && !isSameTile(gesture.last, tile)) {
      gesture.last = tile;
      tiles.stamp(tile.x, tile.y, gesture.isErasing, gesture.recorded);
    }
    const isEditable = editableCellAt(store.cells, tile.x, tile.y) !== null;
    setCursorTile((current) => {
      if (!isEditable) return null;
      // Returning the same object within one tile lets React skip the render.
      return current && isSameTile(current, tile) ? current : tile;
    });
  };

  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (gesture.kind === 'stroke' && gesture.recorded.size > 0) commitEdit();
    if (gesture.kind === 'move entity' && gesture.hasMoved) commitEdit(gesture.cell);
    if (gesture.kind === 'copy region') {
      tiles.copyRegion(gesture.cell, gesture.rect);
      setRegion(null);
    }
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = entityUnder(event);
    if (!hit) return;
    const { cell, ref } = hit;
    if (ref.kind === 'link' && onFollowLink && (event.ctrlKey || event.metaKey)) {
      onFollowLink(joinPath(levelFolder(cell.path), cell.level.links[ref.index].dest));
    } else {
      entities.edit(cell, ref);
    }
  };

  const onWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    camera.zoomAround(canvasPoint(event), event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
    onZoom();
  };

  const zoomIn = () => {
    camera.zoomBy(ZOOM_STEP);
    onZoom();
  };
  const zoomOut = () => {
    camera.zoomBy(1 / ZOOM_STEP);
    onZoom();
  };

  const onPointerLeave = () => setCursorTile(null);

  return {
    region,
    cursorTile,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerLeave, onDoubleClick, onWheel },
    zoomIn,
    zoomOut,
  };
}
