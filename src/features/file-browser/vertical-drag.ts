import type { MouseEvent as ReactMouseEvent } from 'react';

/** Follow the mouse from a mousedown to its release, reporting the distance moved in pixels. */
export function trackVerticalDrag(start: ReactMouseEvent, onMove: (deltaY: number) => void): void {
  start.preventDefault();
  const move = (event: MouseEvent) => onMove(event.clientY - start.clientY);
  const stop = () => {
    document.removeEventListener('mousemove', move);
    document.removeEventListener('mouseup', stop);
  };
  document.addEventListener('mousemove', move);
  document.addEventListener('mouseup', stop);
}
