import type { CellMap, StitchedCell } from './cells';

const MAX_UNDO_STEPS = 60;

/** The tiles of one layer before an edit. */
interface Snapshot {
  cellKey: string;
  layer: number;
  tiles: Int16Array;
}

export interface RestoredLayer {
  cell: StitchedCell;
  layer: number;
}

/** Undo and redo of tile edits, shared by all cells of a map. */
export class EditHistory {
  private undoStack: Snapshot[] = [];
  private redoStack: Snapshot[] = [];

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Call before changing the tiles of a layer. */
  record(cell: StitchedCell, layer: number): void {
    this.undoStack.push(snapshot(cell, layer));
    if (this.undoStack.length > MAX_UNDO_STEPS) this.undoStack.shift();
    this.redoStack = [];
  }

  /** Returns the layer that changed and needs redrawing. */
  undo(cells: CellMap): RestoredLayer | null {
    return restore(cells, this.undoStack, this.redoStack);
  }

  redo(cells: CellMap): RestoredLayer | null {
    return restore(cells, this.redoStack, this.undoStack);
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}

function snapshot(cell: StitchedCell, layer: number): Snapshot {
  return { cellKey: cell.key, layer, tiles: cell.level.layers[layer].tiles.slice() };
}

function restore(cells: CellMap, from: Snapshot[], to: Snapshot[]): RestoredLayer | null {
  const saved = from.pop();
  if (!saved) return null;
  const cell = cells.get(saved.cellKey);
  if (!cell?.level.layers[saved.layer]) return null;
  to.push(snapshot(cell, saved.layer));
  cell.level.layers[saved.layer].tiles = saved.tiles;
  return { cell, layer: saved.layer };
}
