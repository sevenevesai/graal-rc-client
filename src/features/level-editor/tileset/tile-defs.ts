/**
 * Tile definitions replace parts of the base tileset for levels whose name starts with a prefix.
 * The server lists them in `levels/tiledefs/tiledefsOffline.txt`, one per line:
 *
 *   <image>,<prefix>,<type>,<x>,<y>
 */

export const TILE_DEF_TYPE = {
  /** Starts from an empty tileset: everything drawn before it is discarded. */
  DEFAULT: 0,
  NEW: 1,
  TILEDEF2: 4,
  TERRAIN: 5,
} as const;

export interface TileDef {
  image: string;
  prefix: string;
  /** One of TILE_DEF_TYPE. Scripts and files may contain other numbers, which only affect order. */
  type: number;
  /** Where the image goes in the tileset, in pixels. */
  x: number;
  y: number;
}

/** Lines that are not definitions are skipped. */
export function parseTileDefs(text: string): TileDef[] {
  const defs: TileDef[] = [];
  for (const line of text.split(/\r?\n/)) {
    const fields = line.split(',').map((field) => field.trim());
    if (fields.length < 5 || !fields[0]) continue;
    const [image, prefix] = fields;
    const [type, x, y] = fields.slice(2, 5).map(Number);
    if (![type, x, y].every(Number.isFinite)) continue;
    defs.push({ image, prefix, type, x, y });
  }
  return defs;
}

/** Drawing order. The most specific definition is drawn last, on top of the others. */
export function sortTileDefs(defs: readonly TileDef[]): TileDef[] {
  const priority = (def: TileDef) => def.prefix.length + def.type * 100;
  return [...defs].sort((a, b) => priority(a) - priority(b));
}

export function filterTileDefs(defs: readonly TileDef[], levelName: string): TileDef[] {
  return defs.filter((def) => levelName.startsWith(def.prefix));
}
