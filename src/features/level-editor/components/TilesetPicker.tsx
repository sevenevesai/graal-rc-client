import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { brushFromTileset, type Brush } from '../level/brush';
import {
  TILESET_COLUMNS,
  TILESET_HEIGHT_PX,
  TILESET_ROWS,
  TILESET_WIDTH_PX,
} from '../level/tile-codec';
import { clamp, normalizeRect, type TileRect } from '../level/tile-rect';
import { TILE_PX } from '../level/types';

interface TilesetPickerProps {
  tileset: CanvasImageSource | null;
  onPick: (brush: Brush) => void;
}

/** The tileset at full size. Dragging over tiles makes them the brush. */
export const TilesetPicker = memo(function TilesetPicker({ tileset, onPick }: TilesetPickerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selection, setSelection] = useState<TileRect | null>(null);
  /** The selection while it is dragged. State can lag behind when the button is released. */
  const dragRef = useRef<TileRect | null>(null);

  const drag = (rect: TileRect) => {
    dragRef.current = rect;
    setSelection(rect);
  };

  const draw = useCallback(() => {
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;
    context.fillStyle = '#0f172a';
    context.fillRect(0, 0, TILESET_WIDTH_PX, TILESET_HEIGHT_PX);
    context.imageSmoothingEnabled = false;
    if (tileset) context.drawImage(tileset, 0, 0);
    if (tileset && selection) drawSelection(context, selection);
  }, [tileset, selection]);
  useEffect(draw, [draw]);

  const tileUnder = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const column = Math.floor((event.clientX - bounds.left) / TILE_PX);
    const row = Math.floor((event.clientY - bounds.top) / TILE_PX);
    return { x: clamp(column, 0, TILESET_COLUMNS - 1), y: clamp(row, 0, TILESET_ROWS - 1) };
  };

  return (
    <canvas
      ref={canvasRef}
      width={TILESET_WIDTH_PX}
      height={TILESET_HEIGHT_PX}
      className="max-w-none cursor-crosshair"
      style={{ imageRendering: 'pixelated' }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const { x, y } = tileUnder(event);
        drag({ x0: x, y0: y, x1: x, y1: y });
      }}
      onPointerMove={(event) => {
        if (!dragRef.current) return;
        const { x, y } = tileUnder(event);
        drag({ ...dragRef.current, x1: x, y1: y });
      }}
      onPointerUp={() => {
        if (dragRef.current) onPick(brushFromTileset(dragRef.current));
        dragRef.current = null;
      }}
    />
  );
});

function drawSelection(context: CanvasRenderingContext2D, selection: TileRect): void {
  const rect = normalizeRect(selection);
  const x = rect.x * TILE_PX;
  const y = rect.y * TILE_PX;
  const width = rect.width * TILE_PX;
  const height = rect.height * TILE_PX;
  context.strokeStyle = '#22c55e';
  context.lineWidth = 2;
  context.strokeRect(x + 1, y + 1, width - 2, height - 2);
  context.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
}
