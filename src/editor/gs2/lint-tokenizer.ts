/**
 * Dependency-free GS2 tokeniser and bracket scanner. The linter runs in both
 * the renderer and the main process, so nothing here may import Monaco or UI code.
 */
import { KEYWORDS } from './keywords';

export interface Token {
  type: 'IDENTIFIER' | 'STRING' | 'NUMBER' | 'OPERATOR' | 'SYMBOL' | 'KEYWORD';
  value: string;
  /** 1-based. */
  line: number;
  /** 1-based. */
  column: number;
}

export interface BracketImbalance {
  /** Net count of opening minus closing characters. */
  balance: number;
  /** Line of the last opening character, or 1 when there are only extra closers. */
  line: number;
}

const KEYWORD_SET = new Set(KEYWORDS);

const TWO_CHAR_OPERATORS = new Set([
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '+=',
  '-=',
  '*=',
  '/=',
  '++',
  '--',
  '<<',
  '>>',
  '??',
  '?.',
  '**',
  '%=',
  '^=',
  '&=',
  '|=',
]);

const SYMBOL_CHARS = '{}()[],;:@|.?+-*/%^&!<>=~';

/** Net open-minus-close count for one bracket pair, ignoring strings and comments. */
export function findImbalance(
  content: string,
  openChar: string,
  closeChar: string,
): BracketImbalance | null {
  let balance = 0;
  let stringChar = '';
  let comment: '' | '//' | '/*' = '';
  let lastOpenLine = 0;
  let line = 1;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const next = content[i + 1];
    if (char === '\n') line++;

    if (comment) {
      if (comment === '//' && char === '\n') comment = '';
      else if (comment === '/*' && char === '*' && next === '/') {
        comment = '';
        i++;
      }
      continue;
    }
    if (stringChar) {
      if (char === stringChar && content[i - 1] !== '\\') stringChar = '';
      continue;
    }
    if (char === '"' || char === "'") {
      stringChar = char;
    } else if (char === '/' && (next === '/' || next === '*')) {
      comment = next === '/' ? '//' : '/*';
      i++;
    } else if (char === openChar) {
      balance++;
      lastOpenLine = line;
    } else if (char === closeChar) {
      balance--;
    }
  }

  if (balance === 0) return null;
  return { balance, line: balance > 0 ? lastOpenLine : 1 };
}

export function tokenize(content: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let lineStart = 0;

  while (i < content.length) {
    const char = content[i];
    const column = i - lineStart + 1;

    if (char === '\n') {
      line++;
      lineStart = i + 1;
      i++;
      continue;
    }
    if (/\s/.test(char)) {
      i++;
      continue;
    }

    if (char === '/' && content[i + 1] === '/') {
      while (i < content.length && content[i] !== '\n') i++;
      continue;
    }
    if (char === '/' && content[i + 1] === '*') {
      i += 2;
      while (i < content.length && !(content[i] === '*' && content[i + 1] === '/')) {
        if (content[i] === '\n') {
          line++;
          lineStart = i + 1;
        }
        i++;
      }
      i += 2;
      continue;
    }

    if (char === '"' || char === "'") {
      const start = i;
      const startLine = line;
      i++;
      while (i < content.length && (content[i] !== char || content[i - 1] === '\\')) {
        if (content[i] === '\n') {
          line++;
          lineStart = i + 1;
        }
        i++;
      }
      i++;
      tokens.push({
        type: 'STRING',
        value: content.substring(start, i),
        line: startLine,
        column,
      });
      continue;
    }

    if (/[0-9]/.test(char) || (char === '.' && /[0-9]/.test(content[i + 1]))) {
      const start = i;
      if (char === '.') i++;
      while (i < content.length && /[0-9.]/.test(content[i])) i++;
      if (content[start] === '0' && (content[start + 1] === 'x' || content[start + 1] === 'X')) {
        while (i < content.length && /[0-9a-fA-F]/.test(content[i])) i++;
      }
      tokens.push({ type: 'NUMBER', value: content.substring(start, i), line, column });
      continue;
    }

    const twoChars = content.substring(i, i + 2);
    if (TWO_CHAR_OPERATORS.has(twoChars)) {
      tokens.push({ type: 'OPERATOR', value: twoChars, line, column });
      i += 2;
      continue;
    }
    if (SYMBOL_CHARS.includes(char)) {
      tokens.push({ type: 'SYMBOL', value: char, line, column });
      i++;
      continue;
    }

    // `#` starts the GS1 macros (#v, #s, ...), which read as identifiers.
    if (/[a-zA-Z_#]/.test(char)) {
      const start = i;
      while (i < content.length && /[a-zA-Z0-9_#]/.test(content[i])) i++;
      const value = content.substring(start, i);
      tokens.push({ type: KEYWORD_SET.has(value) ? 'KEYWORD' : 'IDENTIFIER', value, line, column });
      continue;
    }

    i++;
  }

  return tokens;
}

/** Number of top-level arguments in the call whose `(` is at `openIndex`. */
export function countCallArguments(tokens: Token[], openIndex: number): number {
  if (tokens[openIndex]?.value !== '(') return 0;

  let depth = 1;
  let commas = 0;
  let hasContent = false;
  for (let i = openIndex + 1; i < tokens.length && depth > 0; i++) {
    const token = tokens[i];
    if (token.value === '(') {
      depth++;
      hasContent = true;
    } else if (token.value === ')') {
      depth--;
    } else if (token.value === ',' && depth === 1) {
      commas++;
    } else if (depth === 1 && token.type !== 'SYMBOL') {
      hasContent = true;
    }
  }

  return hasContent ? commas + 1 : 0;
}
