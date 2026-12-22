import { describe, expect, it } from 'vitest';
import {
  ROW_HEIGHT_PX,
  scrollTopToCenter,
  visibleRows,
} from '../../src/features/file-browser/row-window';

describe('visibleRows', () => {
  it('covers the viewport with some rows to spare', () => {
    const viewportHeight = 10 * ROW_HEIGHT_PX;
    const { start, end } = visibleRows(100 * ROW_HEIGHT_PX, viewportHeight, 1_000);
    expect(start).toBeLessThan(100);
    expect(end).toBeGreaterThan(110);
    expect(end - start).toBeLessThan(30);
  });

  it('stays within the list', () => {
    expect(visibleRows(0, 400, 3)).toEqual({ start: 0, end: 3 });
    expect(visibleRows(0, 400, 0)).toEqual({ start: 0, end: 0 });
  });
});

describe('scrollTopToCenter', () => {
  it('puts the middle of the row in the middle of the viewport', () => {
    const top = scrollTopToCenter(50, 400);
    expect(50 * ROW_HEIGHT_PX + ROW_HEIGHT_PX / 2 - top).toBe(200);
  });

  it('does not scroll past the top', () => {
    expect(scrollTopToCenter(1, 400)).toBe(0);
  });
});
