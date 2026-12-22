/**
 * Lookup structures over the GS2 dataset, shared by the Monaco providers and
 * the linter. Function, property and global names are keyed lowercase because
 * the engine resolves them case-insensitively; event names keep their
 * canonical casing.
 */
import { CORE_FUNCTIONS } from './core-functions';
import { EVENTS } from './events';
import { GLOBAL_VARIABLES } from './global-variables';
import { GUI_CONTROL_TYPES } from './gui-controls';
import { GUI_ENTRY_TYPES } from './gui-entries';
import { LEVEL_PROPERTIES } from './level-properties';
import { MUDLIB_FUNCTIONS } from './mudlib-functions';
import { NPC_PROPERTIES } from './npc-properties';
import { PLAYER_PROPERTIES } from './player-properties';
import type { FunctionSignature } from './types';

/** Prefers documented signatures over generated ones, then more parameters, then longer text. */
function richness(f: FunctionSignature): number {
  return (f.approximate ? 0 : 1_000_000) + f.parameters.length * 1_000 + f.description.length;
}

function byLowerName<T extends { name: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.name.toLowerCase(), item]));
}

/** Every function with a signature, one per name, including methods of GUI controls. */
function collectFunctions(): FunctionSignature[] {
  const candidates = [
    ...CORE_FUNCTIONS,
    ...MUDLIB_FUNCTIONS,
    ...GUI_CONTROL_TYPES.flatMap((c) => c.methods),
    ...GUI_ENTRY_TYPES.flatMap((e) => e.methods),
  ];
  const best = new Map<string, FunctionSignature>();
  for (const f of candidates) {
    const key = f.name.toLowerCase();
    const current = best.get(key);
    if (!current || richness(f) >= richness(current)) best.set(key, f);
  }
  return [...best.values()];
}

export const ALL_FUNCTIONS: FunctionSignature[] = collectFunctions();

export const FUNCTIONS_MAP = byLowerName(ALL_FUNCTIONS);
export const GLOBALS_MAP = byLowerName(GLOBAL_VARIABLES);
export const PLAYER_PROPS_MAP = byLowerName(PLAYER_PROPERTIES);
export const NPC_PROPS_MAP = byLowerName(NPC_PROPERTIES);
export const LEVEL_PROPS_MAP = byLowerName(LEVEL_PROPERTIES);
export const EVENTS_MAP = new Map(EVENTS.map((e) => [e.name, e]));
