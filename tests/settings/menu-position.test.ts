import { describe, expect, it } from 'vitest';

import { placeInViewport } from '../../src/components/menu-position';

const viewport = { width: 1000, height: 800 };
const menu = { width: 200, height: 300 };

describe('placeInViewport', () => {
  it('keeps the anchor when the menu fits', () => {
    expect(placeInViewport({ x: 100, y: 100 }, menu, viewport)).toEqual({ x: 100, y: 100 });
  });

  it('flips left of the anchor when it would overflow the right edge', () => {
    expect(placeInViewport({ x: 900, y: 100 }, menu, viewport)).toEqual({ x: 700, y: 100 });
  });

  it('flips above the anchor when it would overflow the bottom edge', () => {
    expect(placeInViewport({ x: 100, y: 700 }, menu, viewport)).toEqual({ x: 100, y: 400 });
  });

  it('clamps to the padding when flipping would leave the window', () => {
    expect(placeInViewport({ x: 50, y: 790 }, { width: 400, height: 900 }, viewport)).toEqual({
      x: 50,
      y: 8,
    });
    expect(placeInViewport({ x: 990, y: 10 }, { width: 1200, height: 100 }, viewport).x).toBe(8);
  });
});
