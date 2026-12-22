import { useEffect, useState } from 'react';
import type { Rect } from './tooltip-position';

/** The on-screen area of the element matching `selector`, kept current; null while absent. */
export function useElementRect(selector: string | undefined): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (!selector) {
      setRect(null);
      return;
    }
    const measure = () =>
      setRect(document.querySelector(selector)?.getBoundingClientRect() ?? null);
    let frame = 0;
    const measureNextFrame = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('resize', measureNextFrame);
    window.addEventListener('scroll', measureNextFrame, true);
    // A step can point into a panel or dialog that is still about to render.
    const observer = new MutationObserver(measureNextFrame);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('resize', measureNextFrame);
      window.removeEventListener('scroll', measureNextFrame, true);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [selector]);

  return rect;
}
