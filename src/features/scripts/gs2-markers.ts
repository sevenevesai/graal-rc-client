import type * as Monaco from 'monaco-editor';
import { DiagnosticSeverity, lintGS2 } from '../../editor/gs2/gs2-linter';

function toMarkerSeverity(
  severity: DiagnosticSeverity,
  { Error, Warning, Hint, Info }: typeof Monaco.MarkerSeverity,
): Monaco.MarkerSeverity {
  switch (severity) {
    case DiagnosticSeverity.Error:
      return Error;
    case DiagnosticSeverity.Warning:
      return Warning;
    case DiagnosticSeverity.Hint:
      return Hint;
    default:
      return Info;
  }
}

/**
 * Lint a script into Monaco markers, each one character wide. The linter reports column 0, or a
 * line past the end, when it has no exact position (unbalanced braces); Monaco would misplace such
 * markers, so they are clamped to the text.
 */
export function lintToMarkers(
  script: string,
  severities: typeof Monaco.MarkerSeverity,
): Monaco.editor.IMarkerData[] {
  const lineCount = script.split('\n').length;
  return lintGS2(script).diagnostics.map(({ line, column, message, code, severity }) => {
    const lineNumber = Math.max(1, Math.min(line, lineCount));
    const startColumn = Math.max(1, column);
    return {
      severity: toMarkerSeverity(severity, severities),
      message: code ? `${message} (${code})` : message,
      startLineNumber: lineNumber,
      endLineNumber: lineNumber,
      startColumn,
      endColumn: startColumn + 1,
    };
  });
}
