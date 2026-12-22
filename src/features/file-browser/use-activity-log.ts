import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { onEvent } from '../../lib/ipc';
import type { FileBrowserSavedState } from './saved-state';
import { trackVerticalDrag } from './vertical-drag';

const MAX_ENTRIES = 100;
const DEFAULT_HEIGHT_PX = 96;
const MIN_HEIGHT_PX = 60;
const MAX_HEIGHT_PX = 300;

/** Transfers and changes to files, as reported by the main process and by this panel. */
export function useActivityLog(saved: FileBrowserSavedState | undefined) {
  const [entries, setEntries] = useState<string[]>(saved?.activityLog ?? []);
  const [height, setHeight] = useState(saved?.activityLogHeight ?? DEFAULT_HEIGHT_PX);

  const add = useCallback(
    (message: string) => setEntries((prev) => [...prev, message].slice(-MAX_ENTRIES)),
    [],
  );
  const clear = useCallback(() => setEntries([]), []);

  useEffect(() => onEvent('file-browser-activity', add), [add]);

  const startResize = (event: MouseEvent) => {
    trackVerticalDrag(event, (deltaY) =>
      setHeight(Math.min(MAX_HEIGHT_PX, Math.max(MIN_HEIGHT_PX, height - deltaY))),
    );
  };

  return { entries, height, add, clear, startResize };
}

export type ActivityLogState = ReturnType<typeof useActivityLog>;
