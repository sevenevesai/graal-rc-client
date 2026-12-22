import { useCallback, useEffect, useRef } from 'react';

/** Scrolled this close to the end still counts as being at the end. */
const BOTTOM_TOLERANCE_PX = 50;
/** The virtualizer measures wrapped rows after the first paint, which moves the end down. */
const MEASURED_AFTER_MS = 50;

/**
 * Keep a scroll container at its end while new messages arrive, unless the user scrolled up.
 * `latestId` identifies the newest message; the message count would stop changing once a full
 * channel starts dropping old messages.
 */
export function useStickToBottom(latestId: string | undefined, paused: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isAtBottom = useRef(true);

  const scrollToBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
    isAtBottom.current = true;
  }, []);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    isAtBottom.current = scrollHeight - scrollTop - clientHeight < BOTTOM_TOLERANCE_PX;
  }, []);

  useEffect(() => {
    if (latestId === undefined || paused || !isAtBottom.current) return;
    const frame = requestAnimationFrame(scrollToBottom);
    return () => cancelAnimationFrame(frame);
  }, [latestId, paused, scrollToBottom]);

  useEffect(() => {
    const timer = setTimeout(scrollToBottom, MEASURED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [scrollToBottom]);

  return { containerRef, handleScroll, scrollToBottom };
}
