import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Track whether a horizontal strip has content hidden on either side, for strips that hide their
 * scrollbar and offer buttons instead. Pass whatever the strip renders as `content`, so the
 * buttons are re-evaluated when it changes.
 */
export function useOverflowScroll(content: unknown, stepPx: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const strip = ref.current;
    if (!strip) return;
    const left = strip.scrollLeft > 0;
    // Fractional layout can leave scrollLeft just short of the end.
    const right = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
    setOverflow((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    const strip = ref.current;
    strip?.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    return () => {
      strip?.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [content, measure]);

  const scrollBy = (direction: 'left' | 'right') =>
    ref.current?.scrollBy({ left: direction === 'left' ? -stepPx : stepPx, behavior: 'smooth' });

  return { ref, canScrollLeft: overflow.left, canScrollRight: overflow.right, scrollBy };
}
