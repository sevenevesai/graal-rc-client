import { useCallback, useRef, useState, type UIEvent } from 'react';
import { scrollTopToCenter, visibleRows } from './row-window';

/** Used until the list has been laid out. */
const FALLBACK_VIEWPORT_HEIGHT_PX = 600;

/**
 * Scroll position and visible rows of a list. The position is kept here because the list's DOM
 * node comes and goes with loading, tab and tool switches; whoever renders the rows runs `attach`
 * once they are in place.
 */
export function useScrollWindow(rowCount: number, initialScrollTop: number) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(initialScrollTop);
  const [viewportHeight, setViewportHeight] = useState(FALLBACK_VIEWPORT_HEIGHT_PX);
  const latest = useRef(initialScrollTop);

  const record = useCallback((top: number) => {
    latest.current = top;
    setScrollTop(top);
  }, []);

  const onScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => record(event.currentTarget.scrollTop),
    [record],
  );

  /** A layout effect: restores the position and follows the size of the container. */
  const attach = useCallback(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    container.scrollTop = latest.current;
    const measure = () => setViewportHeight(container.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const scrollToTop = useCallback(() => {
    record(0);
    if (containerRef.current) containerRef.current.scrollTop = 0;
  }, [record]);

  const centerRow = useCallback(
    (row: number) => {
      const top = scrollTopToCenter(row, viewportHeight);
      if (containerRef.current) containerRef.current.scrollTo({ top, behavior: 'smooth' });
      else record(top);
    },
    [record, viewportHeight],
  );

  return {
    containerRef,
    scrollTop,
    ...visibleRows(scrollTop, viewportHeight, rowCount),
    onScroll,
    attach,
    scrollToTop,
    centerRow,
  };
}
