import { createPerServerStore } from './stored-json';
import type { TileDef } from './tile-defs';

export type TileDefScriptKind = 'weapon' | 'class';

/**
 * The script that assembles a server's tilesets, stored so that the tileset stays right while the
 * NPC-Server is disconnected. Fields marked optional are missing from configurations saved by
 * versions that did not know them.
 */
export interface WeaponTileDefsConfig {
  /** Missing means a weapon. */
  readonly kind?: TileDefScriptKind;
  /** Name of the weapon or class. */
  readonly weaponName: string;
  /** Every definition in the script, used only when `scriptText` is missing. */
  readonly defs: TileDef[];
  readonly warnings: string[];
  readonly lastFetched: number;
  readonly scriptText?: string;
  /** Names of the conditions the script branches on, such as a season flag. */
  readonly flags?: string[];
  /** Which of those conditions the user turned on. Missing names are off. */
  readonly flagState?: Record<string, boolean>;
}

export const weaponTileDefs = createPerServerStore<WeaponTileDefsConfig>(
  'graal-rc-weapon-tiledefs-by-server',
);
