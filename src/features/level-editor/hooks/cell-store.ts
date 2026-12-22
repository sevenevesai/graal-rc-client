import type { CellMap, StitchedCell } from '../level/cells';

/**
 * The loaded map. Levels are edited in place, far too often to copy them, so this lives outside
 * React state: whoever changes something the UI shows calls `refresh`.
 */
export class CellStore {
  readonly cells: CellMap = new Map();
  /** Key of the cell the sidebar shows and edits, or an empty string. */
  focusedKey = '';

  constructor(readonly refresh: () => void) {}

  get focusedCell(): StitchedCell | null {
    return this.cells.get(this.focusedKey) ?? null;
  }

  /** The focused cell, unless it failed to load. Edits to such a cell would overwrite the file. */
  get editableCell(): StitchedCell | null {
    const cell = this.focusedCell;
    return cell?.loadError === null ? cell : null;
  }

  focus(key: string): void {
    if (key === this.focusedKey) return;
    this.focusedKey = key;
    this.refresh();
  }
}
