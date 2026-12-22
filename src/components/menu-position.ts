export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * Where to place a menu opened at `anchor` so it stays inside the viewport:
 * it flips to the other side of the anchor when it would overflow right or
 * bottom, then is clamped to `padding` from the top-left edges.
 */
export function placeInViewport(anchor: Point, menu: Size, viewport: Size, padding = 8): Point {
  let x = anchor.x;
  let y = anchor.y;
  if (x + menu.width > viewport.width - padding) x -= menu.width;
  if (y + menu.height > viewport.height - padding) y -= menu.height;
  return { x: Math.max(x, padding), y: Math.max(y, padding) };
}
