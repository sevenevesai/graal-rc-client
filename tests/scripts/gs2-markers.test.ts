import { describe, expect, it } from 'vitest';
import type * as Monaco from 'monaco-editor';
import { lintToMarkers } from '../../src/features/scripts/gs2-markers';

/** Monaco itself needs a browser, and only this enum of it is used. */
const SEVERITY = { Hint: 1, Info: 2, Warning: 4, Error: 8 } as typeof Monaco.MarkerSeverity;

describe('lintToMarkers', () => {
  it('has nothing to say about a valid script', () => {
    expect(lintToMarkers('function onCreated() {\n  echo("hi");\n}\n', SEVERITY)).toEqual([]);
  });

  it('keeps every marker inside the text', () => {
    const markers = lintToMarkers('function onCreated() {', SEVERITY);
    expect(markers).not.toEqual([]);
    for (const marker of markers) {
      expect(marker.startLineNumber).toBe(1);
      expect(marker.startColumn).toBeGreaterThanOrEqual(1);
      expect(marker.endColumn).toBe(marker.startColumn + 1);
    }
    expect(markers.some((marker) => marker.severity === SEVERITY.Error)).toBe(true);
  });
});
