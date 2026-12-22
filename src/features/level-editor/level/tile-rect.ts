/** An inclusive tile rectangle spanned by two corners, in the order they were dragged. */
export interface TileRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function normalizeRect(rect: TileRect): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: Math.min(rect.x0, rect.x1),
    y: Math.min(rect.y0, rect.y1),
    width: Math.abs(rect.x1 - rect.x0) + 1,
    height: Math.abs(rect.y1 - rect.y0) + 1,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
