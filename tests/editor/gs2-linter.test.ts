import { describe, expect, it } from 'vitest';

import { DiagnosticSeverity, lintGS2 } from '../../src/editor/gs2/gs2-linter';

function codes(source: string, options?: Parameters<typeof lintGS2>[1]): string[] {
  return lintGS2(source, options).diagnostics.map((d) => d.code ?? '');
}

describe('lintGS2', () => {
  it('accepts a well-formed script', () => {
    const source =
      'function onCreated() {\n  setshape(1, 32, 32);\n  if (x == 1) { echo("hi"); }\n}';
    expect(lintGS2(source).diagnostics).toEqual([]);
  });

  describe('unknown functions', () => {
    it('hints at a name that is not a built-in', () => {
      const { diagnostics } = lintGS2('function onCreated() { someLibraryCall(1); }');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'UNKNOWN_FUNCTION',
        severity: DiagnosticSeverity.Hint,
      });
    });

    it('warns with a suggestion when the name is one edit from a built-in', () => {
      const { diagnostics } = lintGS2('function onCreated() { setshap(1, 32, 32); }');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'UNKNOWN_FUNCTION',
        severity: DiagnosticSeverity.Warning,
      });
      expect(diagnostics[0].message).toContain("Did you mean 'setshape'?");
    });

    it('ignores functions the script defines, whatever their casing', () => {
      const source = 'function helper() {}\nfunction onCreated() { HELPER(); }';
      expect(codes(source)).toEqual([]);
    });

    it('ignores functions assigned as literals', () => {
      expect(codes('this.cb = function() {};\nfunction onCreated() { cb(); }')).toEqual([]);
    });

    it('does not check member calls', () => {
      expect(codes('function onCreated() { this.whatever(); }')).toEqual([]);
    });

    it('can be switched off', () => {
      expect(codes('function onCreated() { zzzz(); }', { checkUnknownFunctions: false })).toEqual(
        [],
      );
    });
  });

  describe('bracket balance', () => {
    it('reports an unclosed brace as an error', () => {
      const result = lintGS2('function onCreated() {\n  echo(1);\n');
      expect(result.errorCount).toBe(1);
      expect(result.diagnostics[0]).toMatchObject({ code: 'UNBALANCED_BRACES', line: 1 });
      expect(result.diagnostics[0].message).toContain("1 unclosed '{'");
    });

    it('reports an extra closing parenthesis', () => {
      const result = lintGS2('function onCreated() { echo(1)); }');
      expect(result.diagnostics.map((d) => d.message)).toContain(
        "Parentheses are unbalanced: 1 extra closing ')'",
      );
    });

    it('ignores brackets in strings and comments', () => {
      const source = 'function onCreated() {\n  echo("{ (");\n  // }\n  /* ) */\n}';
      expect(codes(source)).toEqual([]);
    });
  });

  describe('event casing', () => {
    it('hints when the casing differs from the canonical name', () => {
      const { diagnostics } = lintGS2('function oncreated() {}');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'EVENT_CASING',
        severity: DiagnosticSeverity.Hint,
      });
      expect(diagnostics[0].message).toContain("'onCreated'");
    });

    it('accepts the canonical casing', () => {
      expect(codes('function onCreated() {}')).toEqual([]);
    });
  });

  describe('assignment in condition', () => {
    it('warns on a single equals sign', () => {
      const { diagnostics } = lintGS2('function onCreated() { if (a = 1) { } }');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'ASSIGNMENT_IN_CONDITION',
        severity: DiagnosticSeverity.Warning,
      });
    });

    it('accepts comparison operators', () => {
      expect(codes('function onCreated() { if (a == 1 && b != 2 && c <= 3) { } }')).toEqual([]);
    });
  });

  describe('deprecated syntax', () => {
    it('warns on GS1 event conditions', () => {
      const { diagnostics } = lintGS2('if (created) { }');
      expect(diagnostics[0]).toMatchObject({ code: 'DEPRECATED_GS1_SYNTAX' });
      expect(diagnostics[0].message).toContain('function onCreated()');
    });

    it('notes deprecated functions with their replacement', () => {
      const { diagnostics } = lintGS2('function onCreated() { putnpc(); }');
      const note = diagnostics.find((d) => d.code === 'DEPRECATED_FUNCTION');
      expect(note?.severity).toBe(DiagnosticSeverity.Information);
      expect(note?.message).toContain('putnpc2');
    });
  });

  describe('parameter counts', () => {
    it('warns when required arguments are missing', () => {
      const { diagnostics } = lintGS2('function onCreated() { setshape(1); }');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({ code: 'PARAM_COUNT' });
      expect(diagnostics[0].message).toContain('expects at least 3 parameter(s), got 1');
    });

    it('does not report surplus arguments', () => {
      expect(codes('function onCreated() { abs(1, 2, 3); }')).toEqual([]);
    });

    it('counts nested calls as one argument', () => {
      expect(codes('function onCreated() { setshape(1, max(2, 3), 4); }')).toEqual([]);
    });

    it('can be switched off', () => {
      expect(
        codes('function onCreated() { setshape(1); }', { checkParameterCount: false }),
      ).toEqual([]);
    });
  });
});
