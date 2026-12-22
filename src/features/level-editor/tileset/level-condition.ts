/**
 * The conditions of a tileset script. They test the name of the level or a server flag, such as
 * `serverr.winter`; anything else is `unknown` and never holds, so a rule that cannot be understood
 * is not applied.
 */

import { splitTopLevel } from './script-text';

type Test =
  | { kind: 'startsWith'; text: string; negated: boolean }
  | { kind: 'equals'; text: string; negated: boolean }
  | { kind: 'flag'; name: string; negated: boolean }
  | { kind: 'unknown' };

/** Alternatives, each a list of tests that must all hold. */
export type Condition = Test[][];

export type FlagState = Readonly<Record<string, boolean>>;

const LEVEL = String.raw`(?:this|player)\.level(?:\.name)?`;
const STARTS_WITH = new RegExp(String.raw`${LEVEL}\s*\.\s*starts?\s*\(\s*(["'])(.*?)\1\s*\)`, 'i');
const EQUALS = new RegExp(
  String.raw`${LEVEL}\s*==\s*(["'])(.*?)\1|(["'])(.*?)\3\s*==\s*${LEVEL}`,
  'i',
);
const FLAG = /^!?\s*([a-z_][\w.]*)\s*(?:(==|!=|>|<|>=|<=)\s*([\w."']+))?$/i;
const LITERAL = /^(true|false|null|\d+|"[^"]*"|'[^']*')$/i;
const LEVEL_PROPERTY = /\.(starts?|level)\b/i;

/** Variables and flags are compared by their last part, in lower case. */
export function variableName(path: string): string {
  return (path.split('.').pop() ?? path).toLowerCase();
}

function parseTest(text: string): Test {
  const test = text.replace(/^\((.*)\)$/s, '$1').trim();
  const negated = test.startsWith('!');

  const startsWith = STARTS_WITH.exec(test);
  if (startsWith) return { kind: 'startsWith', text: startsWith[2], negated };

  const equals = EQUALS.exec(test);
  if (equals) return { kind: 'equals', text: equals[2] ?? equals[4], negated };

  const flag = FLAG.exec(test);
  if (!flag || LEVEL_PROPERTY.test(test)) return { kind: 'unknown' };
  const [, path, operator, value] = flag;
  // Comparing with another variable says nothing about a flag.
  if (value !== undefined && !LITERAL.test(value)) return { kind: 'unknown' };
  const comparesWithOpposite =
    (operator === '==' && /^(false|0|null)$/i.test(value)) ||
    (operator === '!=' && /^(true|1)$/i.test(value));
  return { kind: 'flag', name: variableName(path), negated: negated !== comparesWithOpposite };
}

export function parseCondition(text: string): Condition {
  return splitTopLevel(text, '||').map((alternative) =>
    splitTopLevel(alternative, '&&').map(parseTest),
  );
}

function holds(test: Test, levelName: string, flags: FlagState): boolean {
  switch (test.kind) {
    case 'startsWith':
      return levelName.startsWith(test.text) !== test.negated;
    case 'equals':
      return (levelName === test.text) !== test.negated;
    case 'flag':
      return (flags[test.name] ?? false) !== test.negated;
    case 'unknown':
      return false;
  }
}

export function evaluateCondition(
  condition: Condition,
  levelName: string,
  flags: FlagState,
): boolean {
  return condition.some((tests) => tests.every((test) => holds(test, levelName, flags)));
}

export function flagsIn(condition: Condition): string[] {
  return condition.flat().flatMap((test) => (test.kind === 'flag' ? [test.name] : []));
}
