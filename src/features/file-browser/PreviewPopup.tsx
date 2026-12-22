import { useEffect, useState } from 'react';
import { GaniPreview } from '../gani/GaniPreview';
import { imageDataUrl, isAnimation } from './file-types';
import { serverFileName } from './paths';
import { loadPreview } from './preview-cache';

const POPUP_WIDTH_PX = 320;
const IMAGE_POPUP_HEIGHT_PX = 240;
const ANIMATION_POPUP_HEIGHT_PX = 280;
const MOUSE_GAP_PX = 16;
const VIEWPORT_MARGIN_PX = 16;
/** How far the popup starts above the mouse. */
const RAISE_PX = 60;

/** Mouse position the popup opens next to. */
export interface PopupAnchor {
  x: number;
  y: number;
}

/** Place the popup beside the mouse, on the side where it fits in the window. */
function popupPosition(anchor: PopupAnchor, height: number): { left: number; top: number } {
  const right = anchor.x + MOUSE_GAP_PX;
  const fitsRight = right + POPUP_WIDTH_PX + VIEWPORT_MARGIN_PX <= window.innerWidth;
  const lowestTop = window.innerHeight - height - VIEWPORT_MARGIN_PX;
  return {
    left: fitsRight ? right : anchor.x - POPUP_WIDTH_PX - MOUSE_GAP_PX,
    top: Math.min(lowestTop, Math.max(VIEWPORT_MARGIN_PX, anchor.y - RAISE_PX)),
  };
}

type PreviewState = { status: 'loading' | 'failed' } | { status: 'ready'; data: string };

export function PreviewPopup({ path, anchor }: { path: string; anchor: PopupAnchor }) {
  const name = serverFileName(path);
  const [preview, setPreview] = useState<PreviewState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void loadPreview(path).then((data) => {
      if (!cancelled) setPreview(data === null ? { status: 'failed' } : { status: 'ready', data });
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  const height = isAnimation(name) ? ANIMATION_POPUP_HEIGHT_PX : IMAGE_POPUP_HEIGHT_PX;
  return (
    <div className="fixed z-50 pointer-events-none" style={popupPosition(anchor, height)}>
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl shadow-2xl border border-input-light dark:border-input-dark overflow-hidden backdrop-blur-sm">
        {preview.status === 'loading' && (
          <div className="p-4 flex flex-col items-center gap-2 text-gray-400 dark:text-slate-500">
            <span className="material-icons-round text-xl animate-spin">sync</span>
            <span className="text-xs">Loading...</span>
          </div>
        )}
        {preview.status === 'failed' && (
          <div className="p-4 flex flex-col items-center gap-2 text-danger">
            <span className="material-icons-round text-xl">error_outline</span>
            <span className="text-xs">Failed to load preview</span>
          </div>
        )}
        {preview.status === 'ready' &&
          (isAnimation(name) ? (
            <GaniPreview content={preview.data} fileName={name} />
          ) : (
            <ImagePreview data={preview.data} name={name} />
          ))}
      </div>
    </div>
  );
}

function ImagePreview({ data, name }: { data: string; name: string }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <>
      <div className="flex items-center gap-2 px-3 py-2 bg-inset-light dark:bg-inset-dark/50 border-b border-input-light dark:border-input-dark">
        <span className="material-icons-round text-sm text-emerald-500">image</span>
        <span className="text-xs font-medium text-theme-text truncate max-w-[200px]">{name}</span>
      </div>
      <div className="p-2 flex items-center justify-center min-w-[120px] min-h-[80px]">
        <img
          src={imageDataUrl(name, data)}
          alt={name}
          className="max-w-[300px] max-h-[200px] object-contain rounded-lg"
          onLoad={({ currentTarget }) =>
            setSize({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })
          }
        />
      </div>
      {size && (
        <div className="px-3 py-1.5 bg-inset-light dark:bg-inset-dark/50 border-t border-input-light dark:border-input-dark">
          <span className="text-[10px] text-theme-muted font-mono">
            {size.width} × {size.height}
          </span>
        </div>
      )}
    </>
  );
}
