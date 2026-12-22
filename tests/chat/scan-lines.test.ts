import { describe, expect, it } from 'vitest';
import { classifyScanLine } from '../../src/features/chat/scan-lines';

describe('classifyScanLine', () => {
  it.each([
    ["Scanning for 'timeout' in weapons:", 'section'],
    ['-HUD/Clock:', 'script'],
    ['Config:', 'script'],
    ['Class object_door:', 'script'],
    ['Guard (in level town.nw at pos (30.5, -2)):', 'script'],
    ['>12: setTimer(1);', 'match'],
  ])('recognises %s', (line, expected) => {
    expect(classifyScanLine(line)).toBe(expected);
  });

  it.each(['12: context line', 'player1: hello', 'Two words:', 'hello'])(
    'leaves %s unmarked',
    (line) => {
      expect(classifyScanLine(line)).toBeNull();
    },
  );
});
