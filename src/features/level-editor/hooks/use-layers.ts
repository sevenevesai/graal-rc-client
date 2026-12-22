import { useCallback, useMemo } from 'react';
import type { StitchedCell } from '../level/cells';
import { createEmptyLayer, type Layer } from '../level/types';
import { redrawLayer } from '../render/layer-canvas';
import type { CellStore } from './cell-store';

export interface LayerActions {
  add: () => void;
  /** The base layer cannot be removed. */
  remove: (index: number) => void;
  move: (index: number, by: 1 | -1) => void;
  rename: (index: number, name: string) => void;
  /** Change how the editor shows a layer. This is not saved, so it is not an edit. */
  setDisplay: (index: number, display: Partial<Pick<Layer, 'visible' | 'alpha'>>) => void;
}

/** Layer operations on the focused cell. */
export function useLayers(
  store: CellStore,
  commitEdit: (cell?: StitchedCell) => void,
  activeLayer: number,
  setActiveLayer: (index: number) => void,
): LayerActions {
  const add = useCallback(() => {
    const cell = store.editableCell;
    if (!cell) return;
    const index = cell.level.layers.push(createEmptyLayer()) - 1;
    redrawLayer(cell, index);
    setActiveLayer(index);
    commitEdit(cell);
  }, [store, setActiveLayer, commitEdit]);

  const remove = useCallback(
    (index: number) => {
      const cell = store.editableCell;
      if (!cell || index === 0) return;
      cell.level.layers.splice(index, 1);
      cell.layerCanvases.splice(index, 1);
      const lastLayer = cell.level.layers.length - 1;
      if (activeLayer > lastLayer) setActiveLayer(lastLayer);
      else if (activeLayer === index) setActiveLayer(index - 1);
      commitEdit(cell);
    },
    [store, activeLayer, setActiveLayer, commitEdit],
  );

  const move = useCallback(
    (index: number, by: 1 | -1) => {
      const cell = store.editableCell;
      const target = index + by;
      if (!cell || target < 0 || target >= cell.level.layers.length) return;
      swap(cell.level.layers, index, target);
      swap(cell.layerCanvases, index, target);
      if (activeLayer === index) setActiveLayer(target);
      else if (activeLayer === target) setActiveLayer(index);
      commitEdit(cell);
    },
    [store, activeLayer, setActiveLayer, commitEdit],
  );

  const rename = useCallback(
    (index: number, name: string) => {
      const cell = store.editableCell;
      if (!cell) return;
      cell.level.layers[index].name = name.trim() || null;
      commitEdit(cell);
    },
    [store, commitEdit],
  );

  const setDisplay = useCallback<LayerActions['setDisplay']>(
    (index, display) => {
      const layer = store.focusedCell?.level.layers[index];
      if (!layer) return;
      Object.assign(layer, display);
      store.refresh();
    },
    [store],
  );

  return useMemo(
    () => ({ add, remove, move, rename, setDisplay }),
    [add, remove, move, rename, setDisplay],
  );
}

function swap<T>(items: T[], a: number, b: number): void {
  [items[a], items[b]] = [items[b], items[a]];
}
