import { describe, expect, it } from 'vitest';
import { normalizeFolder, searchLinesWithContext } from '../../electron/integrations/mcp-log-tools';

describe('normalizeFolder', () => {
  it('uses forward slashes, drops a leading slash and ends with one', () => {
    expect(normalizeFolder('\\logs\\chat')).toBe('logs/chat/');
    expect(normalizeFolder('logs/')).toBe('logs/');
    expect(normalizeFolder('')).toBe('');
  });
});

describe('searchLinesWithContext', () => {
  const lines = ['a', 'b match', 'c', 'd', 'e match', 'f'];

  it('returns matches with marked context lines', () => {
    const result = searchLinesWithContext(lines, /match/i, 1, 10, 10_000);
    expect(result.matchCount).toBe(2);
    expect(result.matches[0]).toMatchObject({
      line: 2,
      context: ['  1: a', '> 2: b match', '  3: c'],
    });
    expect(result.truncated).toBe(false);
  });

  it('stops collecting at the match limit but keeps counting', () => {
    const result = searchLinesWithContext(lines, /match/i, 0, 1, 10_000);
    expect(result.matches).toHaveLength(1);
    expect(result.matchCount).toBe(2);
    expect(result.truncated).toBe(true);
  });

  it('stops collecting when the byte budget is spent', () => {
    const result = searchLinesWithContext(lines, /match/i, 0, 10, 30);
    expect(result.matches).toHaveLength(1);
    expect(result.truncated).toBe(true);
  });
});
