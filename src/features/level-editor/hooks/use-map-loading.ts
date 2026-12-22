import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { invoke } from '../../../lib/ipc';
import {
  createCell,
  fileName,
  findCellAt,
  joinPath,
  levelFolder,
  type GridPosition,
  type StitchedCell,
} from '../level/cells';
import { decodeLevel } from '../level/level-transfer';
import {
  detectGridNaming,
  detectNeighbors,
  linkedNeighbors,
  type GridNaming,
  type SiblingFiles,
} from '../level/stitching';
import { createEmptyLevel } from '../level/types';
import type { Camera } from '../render/camera';
import { npcImageName } from '../render/entity-geometry';
import type { ImageCache } from '../render/image-cache';
import type { CellStore } from './cell-store';
import { errorText } from './error-text';

const MAX_PARALLEL_DOWNLOADS = 4;
/** Panning does not render React components, so newly visible cells are found by polling. */
const VIEWPORT_POLL_MS = 600;

/** Loading state of one map. Opening another level replaces it, which cancels what is pending. */
interface MapSession {
  folder: string;
  siblings: SiblingFiles;
  nameAt: GridNaming | null;
  /** Positions of levels that border links lead to. */
  linked: Map<string, GridPosition>;
  requested: Set<string>;
  queue: { path: string; position: GridPosition }[];
  activeDownloads: number;
}

async function listLevels(folder: string): Promise<SiblingFiles> {
  try {
    const result = await invoke('file-browser-list', { path: folder });
    if (!result.success) throw new Error(result.error);
    const files = result.entries.filter((entry) => !entry.isDirectory);
    return new Map(
      files
        .map(({ name }) => [name.toLowerCase(), name] as const)
        .filter(([lowerCaseName]) => lowerCaseName.endsWith('.nw')),
    );
  } catch (error) {
    console.warn(`Could not list ${folder}, so neighbouring levels are not shown:`, error);
    return new Map();
  }
}

async function downloadCell(path: string, position: GridPosition): Promise<StitchedCell> {
  try {
    const result = await invoke('file-browser-download', { path, silent: true });
    if (!result.success) throw new Error(result.error);
    return createCell(path, position, decodeLevel(result.data));
  } catch (error) {
    return createCell(path, position, createEmptyLevel(), errorText(error));
  }
}

interface MapLoadingOptions {
  store: CellStore;
  images: ImageCache;
  camera: Camera;
  canvasRef: RefObject<HTMLCanvasElement>;
  adoptCell: (cell: StitchedCell) => void;
  /** Called before the first cell of a new map is added. */
  onReset: () => void;
  onError: (message: string) => void;
}

/**
 * Loads levels and stitches their neighbours around them. The neighbours of the opened level load
 * at once, and further ones when their position scrolls into view.
 */
export function useMapLoading(options: MapLoadingOptions) {
  const { store, images, camera, canvasRef, adoptCell, onReset, onError } = options;
  const sessionRef = useRef<MapSession | null>(null);

  const addCell = useCallback(
    (cell: StitchedCell) => {
      store.cells.set(cell.key, cell);
      if (cell.loadError === null) adoptCell(cell);
      for (const name of new Set(cell.level.npcs.map(npcImageName))) {
        if (name) void images.load(name).then(store.refresh);
      }
      store.refresh();
    },
    [store, images, adoptCell],
  );

  /** Remember where a cell's border links lead, so maps load whatever their files are called. */
  const followLinks = useCallback(
    (session: MapSession, { key, level, gridX, gridY }: StitchedCell) => {
      const input = { levelName: key, level, siblings: session.siblings };
      for (const { levelName, offset } of linkedNeighbors(input)) {
        if (session.linked.has(levelName)) continue;
        session.linked.set(levelName, {
          gridX: gridX + offset.gridX,
          gridY: gridY + offset.gridY,
        });
      }
    },
    [],
  );

  const pumpQueue = useCallback(
    (session: MapSession) => {
      while (session === sessionRef.current && session.activeDownloads < MAX_PARALLEL_DOWNLOADS) {
        const next = session.queue.shift();
        if (!next) return;
        session.activeDownloads++;
        void downloadCell(next.path, next.position).then((cell) => {
          session.activeDownloads--;
          if (session !== sessionRef.current) return;
          addCell(cell);
          followLinks(session, cell);
          pumpQueue(session);
        });
      }
    },
    [addCell, followLinks],
  );

  const request = useCallback(
    (session: MapSession, levelName: string, position: GridPosition) => {
      if (session.requested.has(levelName)) return;
      session.requested.add(levelName);
      session.queue.push({ path: joinPath(session.folder, levelName), position });
      pumpQueue(session);
    },
    [pumpQueue],
  );

  const openLevel = useCallback(
    (path: string, content: string) => {
      let level = createEmptyLevel();
      let loadError: string | null = null;
      try {
        level = decodeLevel(content);
      } catch (error) {
        loadError = errorText(error);
        onError(`Could not open ${fileName(path)}: ${loadError}`);
      }

      store.cells.clear();
      onReset();
      camera.moveToOrigin();
      const cell = createCell(path, { gridX: 0, gridY: 0 }, level, loadError);
      addCell(cell);
      store.focus(cell.key);

      const session: MapSession = {
        folder: levelFolder(path),
        siblings: new Map(),
        nameAt: detectGridNaming(cell.key),
        linked: new Map(),
        requested: new Set([cell.key]),
        queue: [],
        activeDownloads: 0,
      };
      sessionRef.current = session;
      void listLevels(session.folder).then((siblings) => {
        if (session !== sessionRef.current) return;
        session.siblings = siblings;
        const input = { levelName: cell.key, level: cell.level, siblings };
        for (const [name, position] of detectNeighbors(input)) request(session, name, position);
        followLinks(session, cell);
      });
    },
    [store, camera, addCell, followLinks, request, onReset, onError],
  );

  const loadVisibleCells = useCallback(() => {
    const session = sessionRef.current;
    const canvas = canvasRef.current;
    if (!session || !canvas) return;
    const { left, top, right, bottom } = camera.visibleGrid(canvas);

    for (let gridY = top; session.nameAt && gridY <= bottom; gridY++) {
      for (let gridX = left; gridX <= right; gridX++) {
        const name = session.siblings.get(session.nameAt(gridX, gridY) ?? '');
        if (name && !findCellAt(store.cells, gridX, gridY)) {
          request(session, name, { gridX, gridY });
        }
      }
    }
    for (const [name, position] of session.linked) {
      const { gridX, gridY } = position;
      const isVisible = gridX >= left && gridX <= right && gridY >= top && gridY <= bottom;
      if (isVisible && !findCellAt(store.cells, gridX, gridY)) request(session, name, position);
    }
  }, [store, camera, canvasRef, request]);

  useEffect(() => {
    const timer = window.setInterval(loadVisibleCells, VIEWPORT_POLL_MS);
    return () => {
      window.clearInterval(timer);
      // Nobody will see the neighbours that are still waiting once the editor is closed.
      sessionRef.current?.queue.splice(0);
    };
  }, [loadVisibleCells]);

  return { openLevel, loadVisibleCells };
}
