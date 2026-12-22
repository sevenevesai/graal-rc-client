/**
 * Parses the parts of a tileset script that decide which definitions apply to a level: functions,
 * if/else chains, returns, string assignments and `addtiledef` calls. Other statements, including
 * loops, are skipped.
 */

import { parseCondition, variableName, type Condition } from './level-condition';
import {
  readTileDefArguments,
  type TileDefFunction,
  type TileDefPlacement,
} from './parse-weapon-tile-defs';
import { ScriptScanner } from './script-scanner';
import { isQuoted, unquote } from './script-text';

/** A file name written in the script, or the variable that holds one. */
export type ImageSource = { name: string } | { variable: string };

export type Statement =
  | { kind: 'tileDef'; image: ImageSource; placement: TileDefPlacement }
  | { kind: 'assignment'; variable: string; value: string }
  | { kind: 'if'; branches: Branch[] }
  | { kind: 'return' }
  | { kind: 'function'; body: Statement[] };

interface Branch {
  /** Null for the final `else`. */
  condition: Condition | null;
  body: Statement[];
}

export function parseWeaponScript(source: string): Statement[] {
  const scanner = new ScriptScanner(source);
  const statements: Statement[] = [];
  while (scanner.peek()) {
    // A stray closing brace is skipped so that the functions after it are still found.
    if (!scanner.accept('}')) statements.push(...parseStatement(scanner));
  }
  return statements;
}

/** Parse one statement. A braced block returns its contents, a skipped statement nothing. */
function parseStatement(scanner: ScriptScanner): Statement[] {
  const next = scanner.peek();
  if (next === '{') return parseBlock(scanner);
  if (next === '' || next === '}') return [];

  if (scanner.acceptWord('function')) {
    scanner.readPath();
    scanner.readParentheses();
    return [{ kind: 'function', body: parseBlock(scanner) }];
  }
  if (scanner.acceptWord('if')) return [parseIf(scanner)];
  if (scanner.acceptWord('return')) return [...parseReturned(scanner), { kind: 'return' }];
  if (scanner.acceptWord('for') || scanner.acceptWord('while')) {
    scanner.readParentheses();
    parseStatement(scanner);
    return [];
  }
  if (scanner.acceptWord('else')) {
    parseStatement(scanner);
    return [];
  }

  const path = scanner.readPath();
  if (!path) {
    scanner.skipChar();
    return [];
  }
  if (isTileDefFunction(path)) return parseTileDef(scanner, path);
  if (scanner.accept('=')) return parseAssignment(path, scanner.readStatement());
  if (scanner.peek() === '(') {
    scanner.readParentheses();
    scanner.accept(';');
  } else {
    scanner.readStatement();
  }
  return [];
}

function parseBlock(scanner: ScriptScanner): Statement[] {
  scanner.accept('{');
  const body: Statement[] = [];
  while (scanner.peek() && !scanner.accept('}')) body.push(...parseStatement(scanner));
  return body;
}

function parseIf(scanner: ScriptScanner): Statement {
  const parseBranch = (condition: Condition | null): Branch => ({
    condition,
    body: parseStatement(scanner),
  });
  const branches = [parseBranch(parseCondition(scanner.readParentheses()))];
  while (scanner.acceptWord('else')) {
    if (!scanner.acceptWord('if')) {
      branches.push(parseBranch(null));
      break;
    }
    branches.push(parseBranch(parseCondition(scanner.readParentheses())));
  }
  return { kind: 'if', branches };
}

/** `return addtiledef(...);` adds a definition before it returns. Other values are skipped. */
function parseReturned(scanner: ScriptScanner): Statement[] {
  if (scanner.accept(';')) return [];
  const path = scanner.readPath();
  if (isTileDefFunction(path)) return parseTileDef(scanner, path);
  scanner.readStatement();
  return [];
}

function parseAssignment(path: string, value: string): Statement[] {
  if (!isQuoted(value)) return [];
  return [{ kind: 'assignment', variable: variableName(path), value: unquote(value) }];
}

function isTileDefFunction(name: string): boolean {
  return /^addtiledef2?$/i.test(name);
}

/** GS1 writes the arguments without parentheses, and most tileset scripts use that form. */
function parseTileDef(scanner: ScriptScanner, name: string): Statement[] {
  let argumentText: string;
  if (scanner.peek() === '(') {
    argumentText = scanner.readParentheses();
    scanner.accept(';');
  } else {
    argumentText = scanner.readStatement();
  }
  const parsed = readTileDefArguments(name.toLowerCase() as TileDefFunction, argumentText);
  if ('problem' in parsed) return [];
  return [{ kind: 'tileDef', image: readImageSource(parsed.image), placement: parsed.placement }];
}

const VARIABLE_IMAGE = /^(?:#s\(\s*(?:(?:this|player)\.)?(\w+)\s*\)|(?:this|player)\.(\w+))$/i;

/** `#s(tiles)` and `this.tiles` are variables. Any other bare word is a file name, as in GS1. */
function readImageSource(argument: string): ImageSource {
  const variable = VARIABLE_IMAGE.exec(argument);
  if (variable) return { variable: variableName(variable[1] ?? variable[2]) };
  return { name: unquote(argument) };
}
