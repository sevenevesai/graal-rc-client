/**
 * GS2 linter. Pure TypeScript with no renderer or Monaco imports, because the
 * main process lints scripts during sync as well.
 */
import {
  DEPRECATED_FUNCTIONS,
  DEPRECATED_GS1_EVENTS,
  FUNCTIONS_SET,
  GS2_OPERATOR_WORDS,
  KNOWN_EVENTS,
} from './linter-data';
import { FUNCTIONS_MAP } from './dataset';
import { countCallArguments, findImbalance, tokenize } from './lint-tokenizer';
import type { Token } from './lint-tokenizer';

export const DiagnosticSeverity = {
  Error: 0,
  Warning: 1,
  Information: 2,
  Hint: 3,
} as const;
export type DiagnosticSeverity = (typeof DiagnosticSeverity)[keyof typeof DiagnosticSeverity];

export interface LintDiagnostic {
  /** 1-based. */
  line: number;
  /** 1-based, or 0 when the position is unknown. */
  column: number;
  /** Never set by the linter; consumed as optional by the editor panel. */
  endLine?: number;
  endColumn?: number;
  message: string;
  severity: DiagnosticSeverity;
  code?: string;
}

export interface LintResult {
  file?: string;
  diagnostics: LintDiagnostic[];
  errorCount: number;
  warningCount: number;
}

export interface LinterOptions {
  checkEventCasing: boolean;
  checkAssignmentInCondition: boolean;
  checkDeprecatedSyntax: boolean;
  checkBraceBalance: boolean;
  checkUnknownFunctions: boolean;
  checkParameterCount: boolean;
  checkDeprecatedFunctions: boolean;
}

const DEFAULT_OPTIONS: LinterOptions = {
  checkEventCasing: true,
  checkAssignmentInCondition: true,
  checkDeprecatedSyntax: true,
  checkBraceBalance: true,
  checkUnknownFunctions: true,
  checkParameterCount: true,
  checkDeprecatedFunctions: true,
};

const BRACKET_PAIRS = [
  { open: '{', close: '}', label: 'Curly braces' },
  { open: '(', close: ')', label: 'Parentheses' },
  { open: '[', close: ']', label: 'Square brackets' },
];

const ACCESS_MODIFIERS = new Set(['public', 'private', 'protected', 'static']);

/** True when `a` and `b` differ by at most `max` single-character edits. */
function withinEditDistance(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, curr[j]);
    }
    if (rowMin > max) return false;
    prev = curr;
  }
  return prev[b.length] <= max;
}

/**
 * Closest known built-in one edit away, or null. Names shorter than four
 * characters are skipped as too collision-prone. Graal's own sibling naming
 * (`shoot2` next to `shoot`, `_sort` next to `sort`) is deliberately not
 * treated as a typo.
 */
function nearestBuiltin(lower: string): string | null {
  if (lower.length < 4) return null;
  for (const name of FUNCTIONS_SET) {
    if (!withinEditDistance(lower, name, 1)) continue;
    if (lower === `${name}2` || lower === `${name}3` || lower === `_${name}`) continue;
    return name;
  }
  return null;
}

/**
 * Names callable as bare `foo()` because the script defines them: `function foo`,
 * the access-modifier forms, and function literals assigned to a path
 * (`this.foo = function`). The engine resolves names case-insensitively.
 */
function collectDefinedFunctions(tokens: Token[]): Set<string> {
  const defined = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (token.value === 'function' && next?.type === 'IDENTIFIER') {
      defined.add(next.value.toLowerCase());
    }
    if (ACCESS_MODIFIERS.has(token.value) && next?.value === 'function') {
      const name = tokens[i + 2];
      if (name?.type === 'IDENTIFIER') defined.add(name.value.toLowerCase());
    }
    if (token.value === 'function' && tokens[i - 1]?.value === '=') {
      const assignee = tokens[i - 2];
      if (assignee?.type === 'IDENTIFIER') defined.add(assignee.value.toLowerCase());
    }
  }
  return defined;
}

class GS2Linter {
  private diagnostics: LintDiagnostic[] = [];
  private definedFunctions = new Set<string>();
  private readonly options: LinterOptions;

  constructor(options?: Partial<LinterOptions>) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  lint(content: string, fileName?: string): LintResult {
    this.diagnostics = [];

    if (this.options.checkBraceBalance) this.checkBrackets(content);

    const tokens = tokenize(content);
    this.definedFunctions = collectDefinedFunctions(tokens);
    tokens.forEach((_, i) => this.checkToken(tokens, i));

    const count = (severity: DiagnosticSeverity) =>
      this.diagnostics.filter((d) => d.severity === severity).length;
    return {
      file: fileName,
      diagnostics: this.diagnostics,
      errorCount: count(DiagnosticSeverity.Error),
      warningCount: count(DiagnosticSeverity.Warning),
    };
  }

  private report(
    severity: DiagnosticSeverity,
    at: { line: number; column: number },
    message: string,
    code: string,
  ): void {
    this.diagnostics.push({ line: at.line, column: at.column, message, severity, code });
  }

  private checkBrackets(content: string): void {
    for (const { open, close, label } of BRACKET_PAIRS) {
      const imbalance = findImbalance(content, open, close);
      if (!imbalance) continue;
      const { balance, line } = imbalance;
      const direction = balance > 0 ? 'unclosed' : 'extra closing';
      this.report(
        DiagnosticSeverity.Error,
        { line, column: 0 },
        `${label} are unbalanced: ${Math.abs(balance)} ${direction} '${balance > 0 ? open : close}'`,
        'UNBALANCED_BRACES',
      );
    }
  }

  private checkToken(tokens: Token[], i: number): void {
    const token = tokens[i];
    const next = tokens[i + 1];

    if (token.value === 'if' && next?.value === '(') {
      if (this.options.checkDeprecatedSyntax) this.checkDeprecatedCondition(tokens, i);
      if (this.options.checkAssignmentInCondition) this.checkAssignmentInCondition(tokens, i);
    }

    if (
      this.options.checkEventCasing &&
      token.value === 'function' &&
      next?.type === 'IDENTIFIER' &&
      next.value.startsWith('on')
    ) {
      this.checkEventCasing(next);
    }

    if (token.type === 'IDENTIFIER' && next?.value === '(') this.checkCall(tokens, i);
  }

  /** `if (created)` and the other GS1 event conditions. */
  private checkDeprecatedCondition(tokens: Token[], i: number): void {
    const condition = tokens[i + 2];
    if (
      condition?.type !== 'IDENTIFIER' ||
      tokens[i + 3]?.value !== ')' ||
      !DEPRECATED_GS1_EVENTS.has(condition.value)
    ) {
      return;
    }
    const capitalised = condition.value.charAt(0).toUpperCase() + condition.value.slice(1);
    this.report(
      DiagnosticSeverity.Warning,
      tokens[i],
      `Deprecated GS1 syntax 'if (${condition.value})'. Use 'function on${capitalised}()' instead.`,
      'DEPRECATED_GS1_SYNTAX',
    );
  }

  private checkAssignmentInCondition(tokens: Token[], i: number): void {
    let depth = 1;
    for (let j = i + 2; j < tokens.length && depth > 0; j++) {
      const { value, type } = tokens[j];
      if (value === '(') depth++;
      if (value === ')') depth--;
      if (value === '=' && type === 'SYMBOL' && depth === 1) {
        this.report(
          DiagnosticSeverity.Warning,
          tokens[j],
          "Possible assignment '=' in conditional. Did you mean '==' for comparison?",
          'ASSIGNMENT_IN_CONDITION',
        );
      }
    }
  }

  /** Dispatch ignores event-name case, so a mismatch is a style hint, not a bug. */
  private checkEventCasing(name: Token): void {
    const lower = name.value.toLowerCase();
    for (const event of KNOWN_EVENTS) {
      if (event.toLowerCase() === lower && event !== name.value) {
        this.report(
          DiagnosticSeverity.Hint,
          name,
          `Event '${name.value}' differs from the canonical casing '${event}'.`,
          'EVENT_CASING',
        );
        return;
      }
    }
  }

  private checkCall(tokens: Token[], i: number): void {
    const token = tokens[i];
    const prev = tokens[i - 1]?.value;
    const name = token.value;
    const lower = name.toLowerCase();

    // Definitions, member calls (receiver type unknown), `#s(...)` style GS1
    // macros and word operators such as `"a" SPC (expr)` are not calls to check.
    if (prev === 'function' || prev === '.' || name.startsWith('#')) return;
    if (GS2_OPERATOR_WORDS.has(lower)) return;

    const replacement = DEPRECATED_FUNCTIONS.get(lower);
    if (this.options.checkDeprecatedFunctions && replacement) {
      this.report(
        DiagnosticSeverity.Information,
        token,
        `'${name}' is deprecated. Consider using ${replacement}.`,
        'DEPRECATED_FUNCTION',
      );
    }

    if (!this.options.checkUnknownFunctions || this.definedFunctions.has(lower)) return;

    if (FUNCTIONS_SET.has(lower)) {
      if (this.options.checkParameterCount) this.checkRequiredArguments(tokens, i);
      return;
    }

    // Explicit event calls, constructors and callback dispatch names.
    if (prev === 'new' || name.startsWith('on') || name.startsWith('trigger')) return;

    // Anything else is most likely a class or library function that a
    // single-file linter cannot see. Only a near miss of a built-in is a warning.
    const suggestion = nearestBuiltin(lower);
    if (suggestion) {
      this.report(
        DiagnosticSeverity.Warning,
        token,
        `Unknown function '${name}'. Did you mean '${suggestion}'?`,
        'UNKNOWN_FUNCTION',
      );
    } else {
      this.report(
        DiagnosticSeverity.Hint,
        token,
        `'${name}' is not a known built-in. If it is a class or library function this is expected.`,
        'UNKNOWN_FUNCTION',
      );
    }
  }

  /**
   * Only "too few required arguments" is reported: the dataset's optional and
   * variadic parameters are under-documented, so a "too many" check would be
   * mostly false positives.
   */
  private checkRequiredArguments(tokens: Token[], i: number): void {
    const info = FUNCTIONS_MAP.get(tokens[i].value.toLowerCase());
    if (!info || info.variadic || info.approximate) return;

    const required = info.parameters.filter((p) => !p.optional).length;
    if (required === 0) return;

    const given = countCallArguments(tokens, i + 1);
    if (given < required) {
      this.report(
        DiagnosticSeverity.Warning,
        tokens[i],
        `'${tokens[i].value}' expects at least ${required} parameter(s), got ${given}.`,
        'PARAM_COUNT',
      );
    }
  }
}

export function lintGS2(content: string, options?: Partial<LinterOptions>): LintResult {
  return new GS2Linter(options).lint(content);
}
