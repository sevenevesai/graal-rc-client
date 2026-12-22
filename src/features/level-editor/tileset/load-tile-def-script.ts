import { invoke } from '../../../lib/ipc';
import { getWeaponProgram } from './eval-weapon-tile-defs';
import type { FlagState } from './level-condition';
import { parseWeaponTileDefs } from './parse-weapon-tile-defs';
import type { TileDefScriptKind, WeaponTileDefsConfig } from './weapon-tile-defs-config';

/** Fetch a weapon or class and read its tile definitions. Flags keep their state in `flagState`. */
export async function loadTileDefScript(
  kind: TileDefScriptKind,
  name: string,
  flagState: FlagState = {},
): Promise<WeaponTileDefsConfig> {
  const result = await invoke(kind === 'class' ? 'get-class' : 'get-weapon', { name });
  if (!result.success) throw new Error(result.error);
  if (!result.script) throw new Error(`The ${kind} ${name} has no script`);

  const { flags } = getWeaponProgram(result.script);
  return {
    kind,
    weaponName: name,
    ...parseWeaponTileDefs(result.script),
    lastFetched: Date.now(),
    scriptText: result.script,
    flags,
    flagState: Object.fromEntries(flags.map((flag) => [flag, flagState[flag] ?? false])),
  };
}
