import type { TileDef } from '../tileset/tile-defs';
import { LEVEL_PX, LEVEL_TILES, type LevelData } from './types';

/**
 * One loaded level of a stitched map. The level opened first sits at grid (0, 0), its neighbours at
 * signed offsets, and world coordinates run continuously across all of them.
 */
export interface StitchedCell {
  /** File name, such as `town-a1.nw`. Unique within a map, whose levels share one folder. */
  readonly key: string;
  /** Server path of the file. */
  readonly path: string;
  readonly gridX: number;
  readonly gridY: number;
  /** Edited in place. */
  readonly level: LevelData;
  /** One offscreen canvas of LEVEL_PX x LEVEL_PX per layer. */
  readonly layerCanvases: HTMLCanvasElement[];
  /** Tileset composed for this level's name, or null until the first composition finishes. */
  tileset: CanvasImageSource | null;
  /** How many tile definitions the tileset contains. */
  appliedTileDefs: number;
  /** Tile definitions made by this level's NPCs. They apply to every cell of the map. */
  npcTileDefs: readonly TileDef[];
  /** Incremented when a composition starts, so that an outdated one can tell it was overtaken. */
  compositionId: number;
  isDirty: boolean;
  /** Why the level could not be loaded. Such a cell holds an empty level and is never saved. */
  readonly loadError: string | null;
}

export type CellMap = Map<string, StitchedCell>;

export interface GridPosition {
  gridX: number;
  gridY: number;
}

export function createCell(
  path: string,
  { gridX, gridY }: GridPosition,
  level: LevelData,
  loadError: string | null = null,
): StitchedCell {
  return {
    key: fileName(path),
    path,
    gridX,
    gridY,
    level,
    layerCanvases: [],
    tileset: null,
    appliedTileDefs: 0,
    npcTileDefs: [],
    compositionId: 0,
    isDirty: false,
    loadError,
  };
}

export function fileName(path: string): string {
  return path.split('/').pop() || path;
}

/** Folder of a level. A bare file name is taken to be in `levels`, where servers keep them. */
export function levelFolder(path: string): string {
  const end = path.lastIndexOf('/');
  return end < 0 ? 'levels' : path.slice(0, end);
}

export function joinPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name;
}

/** Top-left corner of a cell in world pixels. */
export function cellOrigin({ gridX, gridY }: GridPosition): { x: number; y: number } {
  return { x: gridX * LEVEL_PX, y: gridY * LEVEL_PX };
}

export function worldTileToCell(
  worldTileX: number,
  worldTileY: number,
): GridPosition & { tileX: number; tileY: number } {
  const gridX = Math.floor(worldTileX / LEVEL_TILES);
  const gridY = Math.floor(worldTileY / LEVEL_TILES);
  return {
    gridX,
    gridY,
    tileX: worldTileX - gridX * LEVEL_TILES,
    tileY: worldTileY - gridY * LEVEL_TILES,
  };
}

/** Linear search: a map has a few dozen cells at most. */
export function findCellAt(cells: CellMap, gridX: number, gridY: number): StitchedCell | null {
  for (const cell of cells.values()) {
    if (cell.gridX === gridX && cell.gridY === gridY) return cell;
  }
  return null;
}

/** The loaded, editable cell under a world tile, with the tile's position inside it. */
export function editableCellAt(
  cells: CellMap,
  worldTileX: number,
  worldTileY: number,
): { cell: StitchedCell; tileX: number; tileY: number } | null {
  const { gridX, gridY, tileX, tileY } = worldTileToCell(worldTileX, worldTileY);
  const cell = findCellAt(cells, gridX, gridY);
  return cell && cell.loadError === null ? { cell, tileX, tileY } : null;
}

/** The part of an area that lies in one cell, in that cell's tiles. `right` and `bottom` are exclusive. */
export interface CoveredTiles {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Top-left corner of the whole area. Outside the cell when the area starts in a neighbour. */
  areaX: number;
  areaY: number;
}

/** Visit the editable cells under an area of world tiles, once per cell rather than per tile. */
export function forEachCoveredCell(
  cells: CellMap,
  area: { x: number; y: number; width: number; height: number },
  visit: (cell: StitchedCell, covered: CoveredTiles) => void,
): void {
  for (const cell of cells.values()) {
    if (cell.loadError !== null) continue;
    const areaX = area.x - cell.gridX * LEVEL_TILES;
    const areaY = area.y - cell.gridY * LEVEL_TILES;
    const left = Math.max(0, areaX);
    const top = Math.max(0, areaY);
    const right = Math.min(LEVEL_TILES, areaX + area.width);
    const bottom = Math.min(LEVEL_TILES, areaY + area.height);
    if (left < right && top < bottom) visit(cell, { left, top, right, bottom, areaX, areaY });
  }
}

export function dirtyCells(cells: CellMap): StitchedCell[] {
  return [...cells.values()].filter((cell) => cell.isDirty);
}

/** Row by row, as the cells appear on the map. */
export function inReadingOrder(cells: Iterable<StitchedCell>): StitchedCell[] {
  return [...cells].sort((a, b) => a.gridY - b.gridY || a.gridX - b.gridX);
}
