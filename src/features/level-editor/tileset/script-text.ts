/** Helpers for reading fragments of GS1 and GS2 source. */

const OPENING = '([{';
const CLOSING = ')]}';

/** Split at `separator`, ignoring those inside brackets or quotes. */
export function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (OPENING.includes(char)) {
      depth++;
    } else if (CLOSING.includes(char)) {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && text.startsWith(separator, i)) {
      parts.push(text.slice(start, i).trim());
      start = i + separator.length;
      i = start - 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

const QUOTED = /^(["'])(.*)\1$/s;

export function isQuoted(text: string): boolean {
  return QUOTED.test(text);
}

export function unquote(text: string): string {
  return QUOTED.exec(text)?.[2] ?? text;
}

/**
 * Value of a numeric expression made of literals, `+` and `*`, or NaN. Tileset offsets are often
 * written as `16*94`, which `Number()` cannot read.
 */
export function evaluateNumber(expression: string): number {
  return expression
    .split('+')
    .map((term) =>
      term
        .split('*')
        .map((factor) => (/^\s*-?\d+(?:\.\d+)?\s*$/.test(factor) ? Number(factor) : NaN))
        .reduce((product, factor) => product * factor, 1),
    )
    .reduce((sum, term) => sum + term, 0);
}
