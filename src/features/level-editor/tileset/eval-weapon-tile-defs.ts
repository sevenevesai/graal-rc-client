/**
 * Runs a tileset script for one level, the way the game client does. Such scripts look like this:
 *
 *   if (player.level.name.starts("town_indoor")) {
 *     addtiledef("tiles-indoor.png", "", 1);
 *     return;
 *   }
 *   addtiledef("tiles-outdoor.png", "", 1);
 *
 * The empty prefix only works because the condition and the `return` limit where it applies.
 * Collecting all calls and sorting them by prefix would give every level both tilesets.
 */

import { evaluateCondition, flagsIn, type FlagState } from './level-condition';
import { parseWeaponScript, type Statement } from './parse-weapon-script';
import type { TileDef } from './tile-defs';

export interface WeaponProgram {
  /** The statements that add the tile definitions. */
  readonly body: readonly Statement[];
  /** Flags the body branches on, in order of appearance. */
  readonly flags: string[];
}

function countTileDefs(statements: readonly Statement[]): number {
  let count = 0;
  for (const statement of statements) {
    if (statement.kind === 'tileDef') count++;
    else if (statement.kind === 'function') count += countTileDefs(statement.body);
    else if (statement.kind === 'if') {
      for (const { body } of statement.branches) count += countTileDefs(body);
    }
  }
  return count;
}

function collectFlags(statements: readonly Statement[], flags = new Set<string>()): Set<string> {
  for (const statement of statements) {
    if (statement.kind !== 'if') continue;
    for (const { condition, body } of statement.branches) {
      if (condition) flagsIn(condition).forEach((flag) => flags.add(flag));
      collectFlags(body, flags);
    }
  }
  return flags;
}

/** The function with the most tile definitions, or the code outside functions if none has any. */
function findTileDefBody(program: Statement[]): Statement[] {
  let best: Statement[] = program.filter((statement) => statement.kind !== 'function');
  let bestCount = 0;
  for (const statement of program) {
    if (statement.kind !== 'function') continue;
    const count = countTileDefs(statement.body);
    if (count > bestCount) {
      best = statement.body;
      bestCount = count;
    }
  }
  return best;
}

let lastScript: string | null = null;
let lastProgram: WeaponProgram = { body: [], flags: [] };

/** Remembers the last script, because every cell of a map evaluates the same one. */
export function getWeaponProgram(script: string): WeaponProgram {
  if (script !== lastScript) {
    const body = findTileDefBody(parseWeaponScript(script));
    lastProgram = { body, flags: [...collectFlags(body)] };
    lastScript = script;
  }
  return lastProgram;
}

/** Runs statements until one returns, and reports whether that happened. */
function run(
  statements: readonly Statement[],
  levelName: string,
  flags: FlagState,
  variables: Map<string, string>,
  defs: TileDef[],
): boolean {
  for (const statement of statements) {
    switch (statement.kind) {
      case 'assignment':
        variables.set(statement.variable, statement.value);
        break;
      case 'tileDef': {
        const { image: source, placement } = statement;
        const image = 'name' in source ? source.name : variables.get(source.variable);
        if (image) defs.push({ image, ...placement });
        break;
      }
      case 'if': {
        const branch = statement.branches.find(
          ({ condition }) => !condition || evaluateCondition(condition, levelName, flags),
        );
        if (branch && run(branch.body, levelName, flags, variables, defs)) return true;
        break;
      }
      case 'return':
        return true;
      case 'function':
        break;
    }
  }
  return false;
}

/**
 * The definitions the script adds for a level, in script order. Prefixes still contain level tokens
 * and have not been matched against the level.
 */
export function evaluateWeaponProgram(
  program: WeaponProgram,
  levelName: string,
  flags: FlagState = {},
): TileDef[] {
  const defs: TileDef[] = [];
  run(program.body, levelName, flags, new Map(), defs);
  return defs;
}
