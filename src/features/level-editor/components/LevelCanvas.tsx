import type { RefObject } from 'react';
import type { useCanvasPointer } from '../hooks/use-canvas-pointer';

interface LevelCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement>;
  pointer: ReturnType<typeof useCanvasPointer>;
  zoom: number;
  onResetView: () => void;
}

export function LevelCanvas({ canvasRef, pointer, zoom, onResetView }: LevelCanvasProps) {
  return (
    <div className="flex-1 min-w-0 relative bg-slate-950">
      <canvas
        ref={canvasRef}
        {...pointer.handlers}
        onContextMenu={(event) => event.preventDefault()}
        className="absolute inset-0 cursor-crosshair"
      />
      <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-slate-900/80 rounded-md px-2 py-1 text-xs">
        <button onClick={pointer.zoomOut} className="px-1 hover:text-white" title="Zoom out">
          −
        </button>
        <span className="w-12 text-center">{Math.round(zoom * 100)}%</span>
        <button onClick={pointer.zoomIn} className="px-1 hover:text-white" title="Zoom in">
          +
        </button>
        <button onClick={onResetView} className="px-1 hover:text-white" title="Reset view">
          ⟲
        </button>
      </div>
    </div>
  );
}
