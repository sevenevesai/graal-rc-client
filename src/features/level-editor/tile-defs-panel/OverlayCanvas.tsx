import { useEffect, useRef } from 'react';
import { TILESET_HEIGHT_PX, TILESET_WIDTH_PX } from '../level/tile-codec';
import type { LevelImages } from '../render/entity-geometry';
import { snapToTile, type OverlayEntry } from '../tileset/tile-def-overlay';

interface OverlayCanvasProps {
  tileset: CanvasImageSource | null;
  images: LevelImages;
  overlays: OverlayEntry[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
}

/** The tileset with the overlays on top, which can be dragged into place. */
export function OverlayCanvas(props: OverlayCanvasProps) {
  const { tileset, images, overlays, selectedId, onSelect, onMove } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The overlay being dragged and the point it was grabbed at. */
  const dragRef = useRef<{ id: string; grabX: number; grabY: number } | null>(null);

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.fillStyle = '#0f172a';
    context.fillRect(0, 0, TILESET_WIDTH_PX, TILESET_HEIGHT_PX);
    if (tileset) context.drawImage(tileset, 0, 0);
    for (const overlay of overlays) {
      const image = images.get(overlay.image);
      if (image) drawOverlay(context, overlay, image, overlay.id === selectedId);
    }
  }, [tileset, images, overlays, selectedId]);

  const pointIn = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const point = pointIn(event);
    const hit = overlays.findLast(({ image: name, x, y }) => {
      const image = images.get(name);
      return (
        image &&
        point.x >= x &&
        point.x < x + image.naturalWidth &&
        point.y >= y &&
        point.y < y + image.naturalHeight
      );
    });
    onSelect(hit?.id ?? null);
    if (!hit) return;
    dragRef.current = { id: hit.id, grabX: point.x - hit.x, grabY: point.y - hit.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const point = pointIn(event);
    const x = Math.max(0, snapToTile(point.x - drag.grabX));
    const y = Math.max(0, snapToTile(point.y - drag.grabY));
    const overlay = overlays.find(({ id }) => id === drag.id);
    if (overlay && (overlay.x !== x || overlay.y !== y)) onMove(drag.id, x, y);
  };

  return (
    <div className="border-b border-slate-800 overflow-scroll bg-slate-950 min-h-[120px] max-h-[200px]">
      <canvas
        ref={canvasRef}
        width={TILESET_WIDTH_PX}
        height={TILESET_HEIGHT_PX}
        className="max-w-none cursor-move"
        style={{ imageRendering: 'pixelated' }}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          dragRef.current = null;
        }}
      />
    </div>
  );
}

function drawOverlay(
  context: CanvasRenderingContext2D,
  { image: name, x, y }: OverlayEntry,
  image: HTMLImageElement,
  isSelected: boolean,
): void {
  const color = isSelected ? '#22c55e' : '#3b82f6';
  context.save();
  context.globalAlpha = 0.7;
  context.drawImage(image, x, y);
  context.globalAlpha = 1;
  context.strokeStyle = color;
  context.lineWidth = isSelected ? 2 : 1;
  context.setLineDash(isSelected ? [] : [4, 4]);
  context.strokeRect(x + 0.5, y + 0.5, image.naturalWidth - 1, image.naturalHeight - 1);
  context.fillStyle = color;
  context.font = '10px monospace';
  context.fillText(name, x + 2, y - 3);
  context.restore();
}
