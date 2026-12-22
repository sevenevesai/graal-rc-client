import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { BrowserContext, LocalEntry } from './types';

/** How long a drag must rest on a collapsed folder or section before it opens. */
const HOVER_EXPAND_DELAY_MS = 400;

export type DragPayload =
  { from: 'server'; folder: string; names: string[] } | { from: 'local'; entries: LocalEntry[] };

export interface DropHandlers {
  onDragOver: (event: DragEvent) => void;
  onDragLeave: (event: DragEvent) => void;
  onDrop: (event: DragEvent) => void;
}

const targetKey = (pane: BrowserContext, path: string) => `${pane}:${path}`;

/** Dragging files from the list onto folders in either tree. */
export function useFileDrag(
  onDrop: (payload: DragPayload, pane: BrowserContext, path: string) => void,
) {
  const [payload, setPayload] = useState<DragPayload | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const hoverTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const cancelHover = (key: string) => {
    clearTimeout(hoverTimers.current.get(key));
    hoverTimers.current.delete(key);
  };

  /** Run `action` once the drag has rested on `key`; drag-over events repeat while it does. */
  const startHover = (key: string, action: () => void) => {
    if (hoverTimers.current.has(key)) return;
    const timer = setTimeout(() => {
      hoverTimers.current.delete(key);
      action();
    }, HOVER_EXPAND_DELAY_MS);
    hoverTimers.current.set(key, timer);
  };

  const end = () => {
    for (const timer of hoverTimers.current.values()) clearTimeout(timer);
    hoverTimers.current.clear();
    setPayload(null);
    setDropTarget(null);
  };

  useEffect(() => {
    const timers = hoverTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const start = (event: DragEvent, dragged: DragPayload) => {
    const names =
      dragged.from === 'server' ? dragged.names : dragged.entries.map((entry) => entry.name);
    event.dataTransfer.setData('text/plain', names.join('\n'));
    event.dataTransfer.effectAllowed = dragged.from === 'server' ? 'copyMove' : 'copy';
    setPayload(dragged);
  };

  /** Handlers for a folder row. Files from the other pane open the folder when they rest on it. */
  const folderHandlers = (
    pane: BrowserContext,
    path: string,
    expand: (path: string) => void,
  ): DropHandlers => {
    const key = targetKey(pane, path);
    return {
      onDragOver: (event) => {
        event.preventDefault();
        const isMove = pane === 'server' && payload?.from !== 'local';
        event.dataTransfer.dropEffect = isMove ? 'move' : 'copy';
        setDropTarget(key);
        if (payload && payload.from !== pane) startHover(key, () => expand(path));
      },
      onDragLeave: (event) => {
        // Moving onto the row's own icon or label also fires a leave event.
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDropTarget(null);
        cancelHover(key);
      },
      onDrop: (event) => {
        event.preventDefault();
        end();
        if (payload) onDrop(payload, pane, path);
      },
    };
  };

  /** Handlers for a section header, which only opens a collapsed section. */
  const headerHandlers = (
    pane: BrowserContext,
    collapsed: boolean,
    expand: () => void,
  ): DropHandlers => {
    const key = `${pane}-header`;
    return {
      onDragOver: (event) => {
        if (!payload || payload.from === pane) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        if (collapsed) startHover(key, expand);
      },
      onDragLeave: () => cancelHover(key),
      onDrop: (event) => {
        event.preventDefault();
        cancelHover(key);
      },
    };
  };

  return {
    start,
    end,
    folderHandlers,
    headerHandlers,
    isDropTarget: (pane: BrowserContext, path: string) => dropTarget === targetKey(pane, path),
  };
}

export type FileDrag = ReturnType<typeof useFileDrag>;
