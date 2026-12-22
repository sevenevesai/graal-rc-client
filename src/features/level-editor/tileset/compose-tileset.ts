import { TILESET_HEIGHT_PX, TILESET_WIDTH_PX } from '../level/tile-codec';
import type { LevelData } from '../level/types';
import { evaluateWeaponProgram, getWeaponProgram } from './eval-weapon-tile-defs';
import { expandLevelTokens, parseWeaponTileDefs } from './parse-weapon-tile-defs';
import { filterTileDefs, sortTileDefs, TILE_DEF_TYPE, type TileDef } from './tile-defs';
import type { WeaponTileDefsConfig } from './weapon-tile-defs-config';

export interface TileDefSources {
  /** From the server's `tiledefsOffline.txt`. */
  server: readonly TileDef[];
  /** The script the user chose for the server. */
  weapon: WeaponTileDefsConfig | null;
  /** Placed by hand in the TileDefs tab. Always shown, so that they can be seen while editing. */
  overlays: readonly TileDef[];
  /** From the NPCs of every loaded cell, with level tokens already expanded. */
  levelNpcs: readonly TileDef[];
}

function weaponTileDefsFor(config: WeaponTileDefsConfig, levelName: string): TileDef[] {
  const defs =
    config.scriptText === undefined
      ? config.defs
      : evaluateWeaponProgram(getWeaponProgram(config.scriptText), levelName, config.flagState);
  return filterTileDefs(expandLevelTokens(defs, levelName), levelName);
}

/**
 * The tile definitions of one level, in drawing order. Definitions from level NPCs come last, in
 * script order and whatever their prefix, because one in any cell applies to the whole map.
 */
export function tileDefsForLevel(levelName: string, sources: TileDefSources): TileDef[] {
  const named = sortTileDefs([
    ...filterTileDefs(sources.server, levelName),
    ...(sources.weapon ? weaponTileDefsFor(sources.weapon, levelName) : []),
    ...sources.overlays,
  ]);
  return [...named, ...sources.levelNpcs];
}

/** Definitions made by a level's NPCs. Their level tokens mean the level they are in. */
export function tileDefsFromNpcs(level: LevelData, levelName: string): TileDef[] {
  return level.npcs.flatMap((npc) =>
    expandLevelTokens(parseWeaponTileDefs(npc.script).defs, levelName),
  );
}

export interface ComposedTileset {
  image: CanvasImageSource;
  /** Definitions drawn. Those whose image is missing are left out. */
  appliedDefs: number;
}

export async function composeTileset(
  base: CanvasImageSource,
  defs: readonly TileDef[],
  loadImage: (name: string) => Promise<HTMLImageElement | null>,
): Promise<ComposedTileset> {
  if (defs.length === 0) return { image: base, appliedDefs: 0 };

  const images = await Promise.all(defs.map((def) => loadImage(def.image)));
  const canvas = document.createElement('canvas');
  canvas.width = TILESET_WIDTH_PX;
  canvas.height = TILESET_HEIGHT_PX;
  const context = canvas.getContext('2d');
  if (!context) return { image: base, appliedDefs: 0 };

  context.imageSmoothingEnabled = false;
  context.drawImage(base, 0, 0);
  let appliedDefs = 0;
  defs.forEach((def, i) => {
    const image = images[i];
    if (!image) return;
    if (def.type === TILE_DEF_TYPE.DEFAULT) context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, def.x, def.y);
    appliedDefs++;
  });
  return { image: canvas, appliedDefs };
}
