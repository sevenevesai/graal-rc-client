import { useEffect, useRef, useState } from 'react';
import { PreviewPopup, type PopupAnchor } from './PreviewPopup';

/** Long enough that moving the mouse down the column does not download every file. */
const HOVER_DELAY_MS = 300;

/** Shows a preview of a server file while hovered. */
export function PreviewButton({ path }: { path: string }) {
  const [anchor, setAnchor] = useState<PopupAnchor | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <>
      <button
        className="p-1 rounded-md text-gray-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-all"
        onMouseEnter={({ clientX, clientY }) => {
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setAnchor({ x: clientX, y: clientY }), HOVER_DELAY_MS);
        }}
        onMouseLeave={() => {
          clearTimeout(timer.current);
          setAnchor(null);
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="material-icons-round text-base">visibility</span>
      </button>
      {anchor && <PreviewPopup path={path} anchor={anchor} />}
    </>
  );
}
