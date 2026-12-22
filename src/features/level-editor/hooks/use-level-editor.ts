import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import { dirtyCells, fileName, type StitchedCell } from '../level/cells';
import type { AddableEntityKind } from '../level/entities';
import { encodeLevel } from '../level/level-transfer';
import { clamp } from '../level/tile-rect';
import { LEVEL_TILES } from '../level/types';
import { Camera } from '../render/camera';
import type { EntityVisibility } from '../render/entity-geometry';
import { exportCellAsPng } from '../render/export-png';
import { ImageCache } from '../render/image-cache';
import { CellStore } from './cell-store';
import { errorText } from './error-text';
import type { LevelEditorSavedState } from './saved-state';
import { useBaseTileset } from './use-base-tileset';
import { useCanvasPointer } from './use-canvas-pointer';
import { useEntityEditing } from './use-entity-editing';
import { useKeyboardShortcuts } from './use-keyboard-shortcuts';
import { useLayers } from './use-layers';
import { useMapLoading } from './use-map-loading';
import { useSaving } from './use-saving';
import { useSceneRenderer } from './use-scene-renderer';
import { useTileDefs } from './use-tile-defs';
import { useTileEditing } from './use-tile-editing';

export interface LevelEditorOptions {
  savedState?: LevelEditorSavedState;
  onStateChange?: (state: LevelEditorSavedState) => void;
  onFollowLink?: (levelPath: string) => void;
  serverName: string;
}

/** All state and behaviour of the level editor. `LevelEditorPanel` lays it out. */
export function useLevelEditor(options: LevelEditorOptions) {
  const { savedState, onStateChange, onFollowLink, serverName } = options;
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const [store] = useState(() => new CellStore(refresh));
  const [images] = useState(() => new ImageCache());
  const [camera] = useState(() => new Camera());
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [visibility, setVisibility] = useState<EntityVisibility>({ links: true, others: true });

  /** The state last sent to the parent, to recognise it when it comes back as `savedState`. */
  const reportedState = useRef<LevelEditorSavedState | null>(null);
  const reportState = useCallback(
    (state: LevelEditorSavedState) => {
      reportedState.current = state;
      onStateChange?.(state);
    },
    [onStateChange],
  );

  const reportFocusedLevel = useCallback(() => {
    const cell = store.editableCell;
    if (!cell) return;
    try {
      const content = encodeLevel(cell.level);
      reportState({ path: cell.path, content, modified: dirtyCells(store.cells).length > 0 });
    } catch (encodingError) {
      setError(`${cell.key} cannot be saved: ${errorText(encodingError)}`);
    }
  }, [store, reportState]);

  /**
   * Finish an edit of `cell`. The parent only knows about the focused level, so that one counts as
   * edited too and is offered when saving.
   */
  const commitEdit = useCallback(
    (cell?: StitchedCell) => {
      if (cell) cell.isDirty = true;
      if (store.editableCell) store.editableCell.isDirty = true;
      reportFocusedLevel();
      store.refresh();
    },
    [store, reportFocusedLevel],
  );

  const tileset = useBaseTileset(serverName, images);
  const tileDefs = useTileDefs(store, images, serverName, tileset.base?.image ?? null);
  const tiles = useTileEditing(store, commitEdit);
  const layers = useLayers(store, commitEdit, tiles.activeLayer, tiles.setActiveLayer);
  const entities = useEntityEditing({
    store,
    images,
    commitEdit,
    refreshNpcTileDefs: tileDefs.refreshNpcTileDefs,
  });
  const saving = useSaving({ store, reportFocusedLevel, onError: setError });

  const { history, setActiveLayer } = tiles;
  const { clearSelection, closeDialog } = entities;
  const resetEditing = useCallback(() => {
    history.clear();
    setActiveLayer(0);
    clearSelection();
    closeDialog();
  }, [history, setActiveLayer, clearSelection, closeDialog]);

  const { openLevel, loadVisibleCells } = useMapLoading({
    store,
    images,
    camera,
    canvasRef,
    adoptCell: tileDefs.adoptCell,
    onReset: resetEditing,
    onError: setError,
  });

  const redrawAfterZoom = useCallback(() => {
    store.refresh();
    loadVisibleCells();
  }, [store, loadVisibleCells]);

  const centerOnCell = useCallback(
    (key: string) => {
      const cell = store.cells.get(key);
      if (!cell || !canvasRef.current) return;
      store.focus(key);
      camera.centerOn(cell, canvasRef.current);
      store.refresh();
    },
    [store, camera],
  );

  useEffect(() => {
    if (!savedState || savedState === reportedState.current) return;
    const key = fileName(savedState.path);
    // Opening a level that is already on the map must not reload it: that would discard the
    // unsaved edits of every cell.
    if (!store.cells.has(key)) openLevel(savedState.path, savedState.content);
    else if (store.focusedKey !== key) centerOnCell(key);
  }, [savedState, store, openLevel, centerOnCell]);

  const openFromServer = useCallback(
    async (path: string) => {
      try {
        const result = await invoke('file-browser-download', { path, silent: true });
        if (!result.success) throw new Error(result.error);
        openLevel(path, result.data);
        reportState({ path, content: result.data, modified: false });
      } catch (downloadError) {
        setError(`Could not download ${path}: ${errorText(downloadError)}`);
      }
    },
    [openLevel, reportState],
  );

  const { drawScene, redraw } = useSceneRenderer(canvasRef, camera);
  const pointer = useCanvasPointer({
    store,
    images,
    camera,
    visibility,
    tiles,
    entities,
    commitEdit,
    redraw,
    onZoom: redrawAfterZoom,
    onFollowLink,
  });
  const { cursorTile, region } = pointer;
  const showsBrush = tiles.tool !== 'fill' && region === null;
  // Runs after every render: levels are edited in place, so no dependency would show the change.
  useEffect(() => {
    drawScene({
      cells: store.cells,
      focusedKey: store.focusedKey,
      images: images.images,
      visibility,
      showGrid,
      selection: entities.selection,
      region,
      brushPreview:
        cursorTile && showsBrush
          ? { brush: tiles.brush, isErasing: tiles.tool === 'erase', ...cursorTile }
          : null,
    });
  });

  useKeyboardShortcuts({
    save: saving.save,
    undo: tiles.undo,
    redo: tiles.redo,
    setTool: tiles.setTool,
    flipBrush: tiles.flip,
    removeSelected: entities.selection ? entities.removeSelected : undefined,
  });

  const resetView = useCallback(() => {
    camera.reset();
    redrawAfterZoom();
  }, [camera, redrawAfterZoom]);

  /** Add an entity to the focused cell, as close to the middle of the view as it can be. */
  const addEntity = useCallback(
    (kind: AddableEntityKind) => {
      const cell = store.editableCell;
      const canvas = canvasRef.current;
      if (!cell || !canvas) return;
      const center = camera.toWorldTile({ x: canvas.width / 2, y: canvas.height / 2 });
      const x = clamp(center.x - cell.gridX * LEVEL_TILES, 0, LEVEL_TILES - 1);
      const y = clamp(center.y - cell.gridY * LEVEL_TILES, 0, LEVEL_TILES - 1);
      entities.add(cell, kind, x, y);
    },
    [store, camera, entities],
  );

  const exportPng = useCallback(() => {
    if (store.focusedCell) exportCellAsPng(store.focusedCell, images.images, visibility);
  }, [store, images, visibility]);

  return {
    canvasRef,
    cells: store.cells,
    focusedCell: store.focusedCell,
    dirtyCells: dirtyCells(store.cells),
    zoom: camera.zoom,
    error,
    dismissError: () => setError(null),
    showGrid,
    setShowGrid,
    visibility,
    setVisibility,
    images,
    tileset,
    tileDefs,
    tiles,
    layers,
    entities,
    addEntity,
    saving,
    openFromServer,
    centerOnCell,
    pointer,
    resetView,
    exportPng,
  };
}
