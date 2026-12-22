import { useCallback, useState } from 'react';
import {
  brushFromLayer,
  flipBrush,
  floodFill,
  isNoOpFill,
  singleTileBrush,
  type Brush,
} from '../level/brush';
import { editableCellAt, forEachCoveredCell, type StitchedCell } from '../level/cells';
import { EditHistory, type RestoredLayer } from '../level/edit-history';
import { layerIndex } from '../level/tile-codec';
import type { TileRect } from '../level/tile-rect';
import { EMPTY_TILE } from '../level/types';
import { redrawLayer, redrawTile } from '../render/layer-canvas';
import type { CellStore } from './cell-store';

export type Tool = 'paint' | 'fill' | 'erase';

/** Tile tools and their undo history. Positions are world tiles, so strokes can cross levels. */
export function useTileEditing(store: CellStore, commitEdit: (cell?: StitchedCell) => void) {
  const [tool, setTool] = useState<Tool>('paint');
  const [brush, setBrush] = useState<Brush>(() => singleTileBrush(0));
  const [activeLayer, setActiveLayer] = useState(0);
  const [history] = useState(() => new EditHistory());

  /**
   * Paint or erase with the brush. `recorded` holds the cells this stroke already changed, so that
   * a whole stroke is one undo step per cell.
   */
  const stamp = useCallback(
    (x: number, y: number, isErasing: boolean, recorded: Set<StitchedCell>) => {
      const area = { x, y, width: brush.width, height: brush.height };
      forEachCoveredCell(store.cells, area, (cell, covered) => {
        const layer = cell.level.layers[activeLayer];
        if (!layer) return;
        for (let tileY = covered.top; tileY < covered.bottom; tileY++) {
          for (let tileX = covered.left; tileX < covered.right; tileX++) {
            const brushIndex = (tileY - covered.areaY) * brush.width + (tileX - covered.areaX);
            const tile = isErasing ? EMPTY_TILE : brush.tiles[brushIndex];
            const index = layerIndex(tileX, tileY);
            if (layer.tiles[index] === tile) continue;
            if (!recorded.has(cell)) {
              history.record(cell, activeLayer);
              recorded.add(cell);
              cell.isDirty = true;
            }
            layer.tiles[index] = tile;
            redrawTile(cell, activeLayer, tileX, tileY);
          }
        }
      });
      store.refresh();
    },
    [store, history, brush, activeLayer],
  );

  /** Flood fill, limited to the cell it starts in. */
  const fill = useCallback(
    (x: number, y: number) => {
      const target = editableCellAt(store.cells, x, y);
      const tiles = target?.cell.level.layers[activeLayer]?.tiles;
      if (!target || !tiles) return;
      const seed = layerIndex(target.tileX, target.tileY);
      if (isNoOpFill(tiles, seed, brush)) return;
      history.record(target.cell, activeLayer);
      floodFill(tiles, seed, brush, (tileX, tileY) =>
        redrawTile(target.cell, activeLayer, tileX, tileY),
      );
      commitEdit(target.cell);
    },
    [store, history, brush, activeLayer, commitEdit],
  );

  const pickTile = useCallback(
    (x: number, y: number) => {
      const target = editableCellAt(store.cells, x, y);
      if (!target) return;
      const layer = target.cell.level.layers[activeLayer];
      const tile = layer?.tiles[layerIndex(target.tileX, target.tileY)] ?? EMPTY_TILE;
      if (tile >= 0) setBrush(singleTileBrush(tile));
    },
    [store, activeLayer],
  );

  const paintWith = useCallback((next: Brush) => {
    setBrush(next);
    setTool('paint');
  }, []);

  /** Take a brush from the tileset, which can also be used to fill. */
  const chooseFromTileset = useCallback((next: Brush) => {
    setBrush(next);
    setTool((current) => (current === 'erase' ? 'paint' : current));
  }, []);

  /** `rect` is in tiles of the cell. */
  const copyRegion = useCallback(
    (cell: StitchedCell, rect: TileRect) => {
      const layer = cell.level.layers[activeLayer];
      if (layer) paintWith(brushFromLayer(layer.tiles, rect));
    },
    [activeLayer, paintWith],
  );

  const flip = useCallback(
    (axis: 'horizontal' | 'vertical') => setBrush((current) => flipBrush(current, axis)),
    [],
  );

  const applyRestored = useCallback(
    (restored: RestoredLayer | null) => {
      if (!restored) return;
      redrawLayer(restored.cell, restored.layer);
      commitEdit(restored.cell);
    },
    [commitEdit],
  );
  const undo = useCallback(
    () => applyRestored(history.undo(store.cells)),
    [store, history, applyRestored],
  );
  const redo = useCallback(
    () => applyRestored(history.redo(store.cells)),
    [store, history, applyRestored],
  );

  return {
    tool,
    setTool,
    brush,
    paintWith,
    chooseFromTileset,
    activeLayer,
    setActiveLayer,
    history,
    stamp,
    fill,
    pickTile,
    copyRegion,
    flip,
    undo,
    redo,
  };
}
