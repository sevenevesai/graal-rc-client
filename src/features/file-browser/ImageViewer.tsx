import { useState, type MouseEvent, type WheelEvent } from 'react';
import { imageDataUrl } from './file-types';
import type { ImageTab } from './saved-state';
import { ToolbarButton } from './ToolbarButton';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 8;
const ZOOM_STEP = 0.25;
const LEFT_BUTTON = 0;

const CENTERED = { x: 0, y: 0 };

interface ImageViewerProps {
  tab: ImageTab;
  onDownload: () => void;
}

export function ImageViewer({ tab, onDownload }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(CENTERED);
  /** Offset between the mouse and the image while dragging. */
  const [grab, setGrab] = useState<{ x: number; y: number } | null>(null);

  const changeZoom = (delta: number) =>
    setZoom((prev) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta)));

  const startPan = (event: MouseEvent) => {
    if (event.button !== LEFT_BUTTON) return;
    event.preventDefault();
    setGrab({ x: event.clientX - pan.x, y: event.clientY - pan.y });
  };
  const movePan = (event: MouseEvent) => {
    if (grab) setPan({ x: event.clientX - grab.x, y: event.clientY - grab.y });
  };
  const endPan = () => setGrab(null);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark">
      <div className="flex items-center justify-between px-4 py-2 border-b border-theme-border bg-surface-light dark:bg-surface-dark">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-emerald-500">image</span>
          <span className="text-sm font-medium text-theme-text">{tab.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarButton icon="zoom_out" title="Zoom out" onClick={() => changeZoom(-ZOOM_STEP)} />
          <span className="text-xs text-theme-muted w-12 text-center font-mono">
            {Math.round(zoom * 100)}%
          </span>
          <ToolbarButton icon="zoom_in" title="Zoom in" onClick={() => changeZoom(ZOOM_STEP)} />
          <button
            onClick={() => {
              setZoom(1);
              setPan(CENTERED);
            }}
            className="px-2 py-1 rounded hover:bg-hover-light dark:hover:bg-hover-dark text-xs text-theme-muted"
            title="Reset zoom"
          >
            Reset
          </button>
          <div className="w-px h-5 bg-gray-200 dark:bg-slate-600 mx-1" />
          <ToolbarButton icon="download" title="Download" onClick={onDownload} />
        </div>
      </div>
      <div
        className={`flex-1 overflow-hidden flex items-center justify-center bg-background-light dark:bg-background-dark ${grab ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={startPan}
        onMouseMove={movePan}
        onMouseUp={endPan}
        onMouseLeave={endPan}
        onWheel={(event: WheelEvent) => changeZoom(event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP)}
      >
        <img
          src={imageDataUrl(tab.name, tab.data)}
          alt={tab.name}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            imageRendering: zoom > 1 ? 'pixelated' : 'auto',
          }}
          className="max-w-none select-none"
          draggable={false}
        />
      </div>
    </div>
  );
}
