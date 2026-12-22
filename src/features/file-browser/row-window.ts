/** Every file row has this height, which is what lets the list compute positions without measuring. */
export const ROW_HEIGHT_PX = 40;
/** Rows rendered beyond each edge, so fast scrolling does not show gaps. */
const OVERSCAN_ROWS = 5;

/** The slice of rows to render, `end` exclusive. */
export function visibleRows(
  scrollTop: number,
  viewportHeight: number,
  rowCount: number,
): { start: number; end: number } {
  return {
    start: Math.max(0, Math.floor(scrollTop / ROW_HEIGHT_PX) - OVERSCAN_ROWS),
    end: Math.min(
      rowCount,
      Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT_PX) + OVERSCAN_ROWS,
    ),
  };
}

export function scrollTopToCenter(row: number, viewportHeight: number): number {
  return Math.max(0, row * ROW_HEIGHT_PX - viewportHeight / 2 + ROW_HEIGHT_PX / 2);
}
