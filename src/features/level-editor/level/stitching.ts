/**
 * Finds the neighbours of a level so the editor can show a map as one canvas. Two signals are used:
 * the file name, when it follows a grid naming scheme, and links placed along a level border.
 * `.gmap` files are not read because they usually live outside the level folder.
 */

import type { GridPosition } from './cells';
import { LEVEL_TILES, type LevelData, type Link } from './types';

/**
 * Lower-case file name of the level at an offset from the one the scheme was detected on, or null
 * when the scheme has no name for that position.
 */
export type GridNaming = (offsetX: number, offsetY: number) => string | null;

/**
 * `town-a1`, `ruins_d1`, `island_i-04`, `levela1`: a column letter and a row number, each with an
 * optional separator before it. This also matches names like `level10`, which is harmless because
 * only files that exist become neighbours.
 */
const LETTER_DIGIT_NAME = /^(.+?)([-_]?)([a-z])([-_]?)(\d+)\.nw$/;
/** `town_0_-1`: two signed numbers. */
const SIGNED_PAIR_NAME = /^(.*?)_(-?\d+)_(-?\d+)\.nw$/;

const FIRST_COLUMN = 'a'.charCodeAt(0);
const LAST_COLUMN = 'z'.charCodeAt(0);

export function detectGridNaming(levelName: string): GridNaming | null {
  const name = levelName.toLowerCase();

  const letterDigit = LETTER_DIGIT_NAME.exec(name);
  if (letterDigit) {
    const [, prefix, beforeLetter, letter, beforeDigits, digits] = letterDigit;
    return (offsetX, offsetY) => {
      const column = letter.charCodeAt(0) + offsetX;
      const row = parseInt(digits, 10) + offsetY;
      if (column < FIRST_COLUMN || column > LAST_COLUMN || row < 0) return null;
      const paddedRow = String(row).padStart(digits.length, '0');
      return `${prefix}${beforeLetter}${String.fromCharCode(column)}${beforeDigits}${paddedRow}.nw`;
    };
  }

  const signedPair = SIGNED_PAIR_NAME.exec(name);
  if (signedPair) {
    const [, prefix, x, y] = signedPair;
    return (offsetX, offsetY) =>
      `${prefix}_${parseInt(x, 10) + offsetX}_${parseInt(y, 10) + offsetY}.nw`;
  }

  return null;
}

const NORTH: GridPosition = { gridX: 0, gridY: -1 };
const SOUTH: GridPosition = { gridX: 0, gridY: 1 };
const WEST: GridPosition = { gridX: -1, gridY: 0 };
const EAST: GridPosition = { gridX: 1, gridY: 0 };

/**
 * The side of the level a border link leads to. The longer side of the link decides which borders
 * count: a full-height strip on the east edge also touches the north and south edges.
 */
function linkDirection({ x, y, width, height }: Link): GridPosition | null {
  if (height >= width) {
    if (x + width >= LEVEL_TILES) return EAST;
    if (x <= 0) return WEST;
  }
  if (width >= height) {
    if (y + height >= LEVEL_TILES) return SOUTH;
    if (y <= 0) return NORTH;
  }
  return null;
}

/**
 * The `.nw` files in the level's folder, by lower-case name. Links and the naming scheme ignore
 * case, but downloads need the name as the server spells it.
 */
export type SiblingFiles = ReadonlyMap<string, string>;

export interface DetectionInput {
  levelName: string;
  level: LevelData;
  siblings: SiblingFiles;
}

export interface Neighbor {
  levelName: string;
  /** Offset from the level that was examined. */
  offset: GridPosition;
}

/** Levels that border links lead to. A level appears once per link. */
export function linkedNeighbors({ levelName, level, siblings }: DetectionInput): Neighbor[] {
  const neighbors: Neighbor[] = [];
  for (const link of level.links) {
    const offset = linkDirection(link);
    const target = link.dest.toLowerCase();
    const targetFile = siblings.get(target);
    if (offset && targetFile && target !== levelName.toLowerCase()) {
      neighbors.push({ levelName: targetFile, offset });
    }
  }
  return neighbors;
}

/**
 * The levels directly around this one. Where both signals name the same level, the grid position
 * wins: authors also put links on borders for other reasons.
 */
export function detectNeighbors(input: DetectionInput): Map<string, GridPosition> {
  const neighbors = new Map<string, GridPosition>();

  const nameAt = detectGridNaming(input.levelName);
  if (nameAt) {
    for (let gridY = -1; gridY <= 1; gridY++) {
      for (let gridX = -1; gridX <= 1; gridX++) {
        if (gridX === 0 && gridY === 0) continue;
        const name = input.siblings.get(nameAt(gridX, gridY) ?? '');
        if (name) neighbors.set(name, { gridX, gridY });
      }
    }
  }

  for (const { levelName, offset } of linkedNeighbors(input)) {
    if (!neighbors.has(levelName)) neighbors.set(levelName, offset);
  }
  return neighbors;
}
