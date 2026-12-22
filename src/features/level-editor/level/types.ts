/** Model of a Graal `.nw` level. The file format is described in `docs/level-editor.md`. */

/** Levels are LEVEL_TILES x LEVEL_TILES tiles. */
export const LEVEL_TILES = 64;
export const TILE_PX = 16;
export const LEVEL_PX = LEVEL_TILES * TILE_PX;
export const TILES_PER_LAYER = LEVEL_TILES * LEVEL_TILES;

/** Marks a cell of a layer that draws nothing. */
export const EMPTY_TILE = -1;

export interface Layer {
  /** Row-major tile indices (`y * LEVEL_TILES + x`), length TILES_PER_LAYER. */
  tiles: Int16Array;
  /** LAYERNAME from the file, or null when the layer has none. */
  name: string | null;
  /** Editor-only, not saved. */
  visible: boolean;
  /** Editor-only opacity from 0 to 1, not saved. */
  alpha: number;
}

/** A warp zone, measured in tiles. */
export interface Link {
  dest: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** An expression such as `playerx`, or a number as text. Never parse these two as integers. */
  destx: string;
  desty: string;
}

export interface Sign {
  x: number;
  y: number;
  /** Lines are joined with \r\n. */
  text: string;
}

export interface NpcData {
  /** Empty when the NPC has no image (written as `-` in the file). */
  image: string;
  x: number;
  y: number;
  /** GS1 or GS2 source. */
  script: string;
}

export interface Chest {
  x: number;
  y: number;
  item: string;
  signIndex: number;
}

export interface Baddy {
  x: number;
  y: number;
  type: number;
  /** Up to three lines. */
  dialog: string[];
}

export interface LevelData {
  layers: Layer[];
  links: Link[];
  signs: Sign[];
  npcs: NpcData[];
  chests: Chest[];
  baddies: Baddy[];
}

export function createEmptyLayer(): Layer {
  return {
    tiles: new Int16Array(TILES_PER_LAYER).fill(EMPTY_TILE),
    name: null,
    visible: true,
    alpha: 1,
  };
}

export function createEmptyLevel(): LevelData {
  return { layers: [createEmptyLayer()], links: [], signs: [], npcs: [], chests: [], baddies: [] };
}
