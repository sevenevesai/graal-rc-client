/**
 * Collects the `addtiledef(image, prefix, type)` and `addtiledef2(image, prefix, x, y)` calls that
 * start a line of a script, whatever conditions surround them. Both syntaxes are common, often in one
 * script:
 *
 *   GS2:  addtiledef("tiles.png", "town", 1);
 *   GS1:  addtiledef tiles.png,town,1;
 *         addtiledef #s(this.tiles),town,5;
 *
 * An image named by a variable yields one definition for each string assigned to that variable. The
 * scripts of level NPCs go through here; `eval-weapon-tile-defs.ts` follows the control flow of the
 * script that builds a server's tilesets.
 */

import { evaluateNumber, splitTopLevel, unquote } from './script-text';
import { TILE_DEF_TYPE, type TileDef } from './tile-defs';

export type TileDefFunction = 'addtiledef' | 'addtiledef2';

/** Everything in a definition except its image, which may still be a variable. */
export type TileDefPlacement = Omit<TileDef, 'image'>;

export interface TileDefArguments {
  image: string;
  placement: TileDefPlacement;
}

/** Read an argument list without its parentheses, or say why it cannot be used. */
export function readTileDefArguments(
  name: TileDefFunction,
  argumentText: string,
): TileDefArguments | { problem: string } {
  const args = splitTopLevel(argumentText, ',');
  const expected = name === 'addtiledef' ? 3 : 4;
  if (args.length !== expected) {
    return { problem: `need ${expected} arguments, got ${args.length}` };
  }
  const [image, prefix, ...numbers] = args;
  const values = numbers.map(evaluateNumber);
  if (!values.every(Number.isFinite)) {
    return { problem: name === 'addtiledef' ? 'non-numeric type' : 'non-numeric x or y' };
  }
  const placement =
    name === 'addtiledef'
      ? { prefix: unquote(prefix), type: values[0], x: 0, y: 0 }
      : { prefix: unquote(prefix), type: TILE_DEF_TYPE.TILEDEF2, x: values[0], y: values[1] };
  return { image, placement };
}

const VARIABLE_REFERENCE = /^#s\(\s*(?:this\.)?(\w+)\s*\)$/i;
const STRING_ASSIGNMENT = /\bthis\.(\w+)\s*=\s*"([^"\n]*)"/g;

function collectStringVariables(script: string): Map<string, Set<string>> {
  const variables = new Map<string, Set<string>>();
  for (const [, name, value] of script.matchAll(STRING_ASSIGNMENT)) {
    const values = variables.get(name) ?? new Set();
    variables.set(name, values.add(value));
  }
  return variables;
}

function possibleImages(image: string, variables: Map<string, Set<string>>): string[] {
  const reference = VARIABLE_REFERENCE.exec(image);
  return reference ? [...(variables.get(reference[1]) ?? [])] : [unquote(image)];
}

const TILE_DEF_LINE = /^(addtiledef2?)\b\s*(.*?)\s*;?\s*$/i;

/** The argument list, without the parentheses that only GS2 puts around it. */
function withoutParentheses(text: string): string {
  if (!text.startsWith('(')) return text;
  const end = text.lastIndexOf(')');
  return text.slice(1, end > 0 ? end : undefined);
}

export function parseWeaponTileDefs(script: string): { defs: TileDef[]; warnings: string[] } {
  // Keep the line breaks of comments: a call is only recognised at the start of a line.
  const source = script.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''));
  const variables = collectStringVariables(source);
  const defs: TileDef[] = [];
  const warnings: string[] = [];

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    const call = TILE_DEF_LINE.exec(line);
    if (!call) continue;

    const parsed = readTileDefArguments(
      call[1].toLowerCase() as TileDefFunction,
      withoutParentheses(call[2]),
    );
    if ('problem' in parsed) {
      warnings.push(`Skipped (${parsed.problem}): ${line}`);
      continue;
    }
    const images = possibleImages(parsed.image, variables);
    if (images.length === 0) warnings.push(`Skipped (unresolved variable in image): ${line}`);
    for (const image of images) defs.push({ image, ...parsed.placement });
  }
  return { defs, warnings };
}

/**
 * Replace the ways a script names the current level (`#L`, `this.level`, `player.level.name`) with
 * the level's name. Parsing keeps these tokens, so one parsed script serves every level.
 */
export function expandLevelTokens(defs: readonly TileDef[], levelName: string): TileDef[] {
  return defs.map((def) => ({
    ...def,
    prefix: def.prefix.replace(
      /#L\b|\b(?:this|player)\.level(?:\.name\b|\b(?!\.))/g,
      () => levelName,
    ),
  }));
}
