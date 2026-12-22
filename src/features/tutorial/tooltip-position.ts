import type { TooltipSide } from './tutorials';

export interface Rect {
  readonly top: number;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const TOOLTIP_WIDTH_PX = 340;
const TARGET_GAP_PX = 16;
const VIEWPORT_MARGIN_PX = 8;

/**
 * Place a tooltip beside its target: on the preferred side when it fits there, else on the first
 * side where it does, else below, pushed back into the viewport.
 */
export function placeTooltip(
  target: Rect,
  tooltip: Size,
  viewport: Size,
  preferred?: TooltipSide,
): { top: number; left: number } {
  const centerX = (target.left + target.right - tooltip.width) / 2;
  const centerY = (target.top + target.bottom - tooltip.height) / 2;
  const positions = {
    bottom: { top: target.bottom + TARGET_GAP_PX, left: centerX },
    top: { top: target.top - TARGET_GAP_PX - tooltip.height, left: centerX },
    left: { top: centerY, left: target.left - TARGET_GAP_PX - tooltip.width },
    right: { top: centerY, left: target.right + TARGET_GAP_PX },
  };

  const sides: TooltipSide[] = ['bottom', 'top', 'left', 'right'];
  if (preferred) sides.unshift(preferred);
  const fitting = sides.find((side) => {
    const { top, left } = positions[side];
    const bottom = top + tooltip.height;
    return top > 0 && left > 0 && bottom < viewport.height && left + tooltip.width < viewport.width;
  });
  if (fitting) return positions[fitting];

  const clamp = (value: number, max: number) =>
    Math.max(VIEWPORT_MARGIN_PX, Math.min(value, max - VIEWPORT_MARGIN_PX));
  return {
    top: clamp(positions.bottom.top, viewport.height - tooltip.height),
    left: clamp(target.left, viewport.width - tooltip.width),
  };
}
