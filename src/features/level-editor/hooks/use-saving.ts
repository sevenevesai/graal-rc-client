import { useCallback, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import { dirtyCells, type StitchedCell } from '../level/cells';
import { encodeLevel } from '../level/level-transfer';
import type { CellStore } from './cell-store';
import { errorText } from './error-text';

interface SavingOptions {
  store: CellStore;
  reportFocusedLevel: () => void;
  onError: (message: string | null) => void;
}

/** Uploads levels. The upload also makes the server reload them; no other packet is needed. */
export function useSaving({ store, reportFocusedLevel, onError }: SavingOptions) {
  const [isSaving, setIsSaving] = useState(false);
  const [isChoosingCells, setIsChoosingCells] = useState(false);

  const uploadCell = useCallback(
    async (cell: StitchedCell) => {
      const wasDirty = cell.isDirty;
      // Cleared before the upload, so that an edit made while it runs marks the cell again.
      cell.isDirty = false;
      try {
        const content = encodeLevel(cell.level);
        const result = await invoke('file-browser-upload', { path: cell.path, data: content });
        if (!result.success) throw new Error(result.error);
      } catch (error) {
        cell.isDirty ||= wasDirty;
        onError(`Failed to save ${cell.key}: ${errorText(error)}`);
      }
    },
    [onError],
  );

  const saveCells = useCallback(
    async (cells: StitchedCell[]) => {
      setIsChoosingCells(false);
      setIsSaving(true);
      onError(null);
      for (const cell of cells) await uploadCell(cell);
      reportFocusedLevel();
      setIsSaving(false);
    },
    [uploadCell, reportFocusedLevel, onError],
  );

  /** Save the focused level, or let the user choose when a map has unsaved edits. */
  const save = useCallback(() => {
    const cell = store.editableCell;
    if (store.cells.size > 1 && dirtyCells(store.cells).length > 0) {
      setIsChoosingCells(true);
    } else if (cell) {
      void saveCells([cell]);
    } else {
      onError('There is no loaded level to save.');
    }
  }, [store, saveCells, onError]);

  const cancelChoice = useCallback(() => setIsChoosingCells(false), []);

  return { isSaving, isChoosingCells, save, saveCells, cancelChoice };
}
