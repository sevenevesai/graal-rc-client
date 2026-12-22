import { useCallback, useState } from 'react';
import type { StitchedCell } from '../level/cells';
import {
  addEntity,
  duplicateEntity,
  entitiesOf,
  moveEntity,
  NEW_ENTITY,
  removeEntity,
  type AddableEntityKind,
  type Entity,
  type EntityRef,
} from '../level/entities';
import { npcImageName } from '../render/entity-geometry';
import type { ImageCache } from '../render/image-cache';
import type { EntitySelection } from '../render/level-renderer';
import type { CellStore } from './cell-store';

export interface EntityDialogState {
  cell: StitchedCell;
  ref: EntityRef;
  /** Cancelling the dialog of an entity that was just added removes it again. */
  isNew: boolean;
}

interface EntityEditingOptions {
  store: CellStore;
  images: ImageCache;
  commitEdit: (cell?: StitchedCell) => void;
  refreshNpcTileDefs: (cell: StitchedCell) => void;
}

export function useEntityEditing(options: EntityEditingOptions) {
  const { store, images, commitEdit, refreshNpcTileDefs } = options;
  const [selection, setSelection] = useState<EntitySelection | null>(null);
  const [dialog, setDialog] = useState<EntityDialogState | null>(null);

  const select = useCallback(
    (cell: StitchedCell, ref: EntityRef) => setSelection({ cellKey: cell.key, ref }),
    [],
  );
  const clearSelection = useCallback(() => setSelection(null), []);
  const edit = useCallback(
    (cell: StitchedCell, ref: EntityRef) => setDialog({ cell, ref, isNew: false }),
    [],
  );
  const closeDialog = useCallback(() => setDialog(null), []);

  const add = useCallback(
    (cell: StitchedCell, kind: AddableEntityKind, x: number, y: number) => {
      const ref = addEntity(cell.level, kind, NEW_ENTITY[kind](x, y));
      select(cell, ref);
      setDialog({ cell, ref, isNew: true });
      commitEdit(cell);
    },
    [select, commitEdit],
  );

  const remove = useCallback(
    (cell: StitchedCell, ref: EntityRef) => {
      removeEntity(cell.level, ref);
      if (ref.kind === 'npc') refreshNpcTileDefs(cell);
      clearSelection();
      commitEdit(cell);
    },
    [refreshNpcTileDefs, clearSelection, commitEdit],
  );

  const removeSelected = useCallback(() => {
    const cell = selection && store.cells.get(selection.cellKey);
    if (cell) remove(cell, selection.ref);
  }, [store, selection, remove]);

  const duplicate = useCallback(
    (cell: StitchedCell, ref: EntityRef): EntityRef => {
      const copy = duplicateEntity(cell.level, ref);
      select(cell, copy);
      commitEdit(cell);
      return copy;
    },
    [select, commitEdit],
  );

  /** Move while dragging. The edit is committed when the drag ends. */
  const move = useCallback(
    (cell: StitchedCell, ref: EntityRef, x: number, y: number) => {
      moveEntity(cell.level, ref, x, y);
      cell.isDirty = true;
      store.refresh();
    },
    [store],
  );

  const saveDialog = useCallback(
    (entity: Entity) => {
      if (!dialog) return;
      const { cell, ref } = dialog;
      const list: Entity[] = entitiesOf(cell.level, ref.kind);
      list[ref.index] = entity;
      if (ref.kind === 'npc') {
        const imageName = npcImageName(cell.level.npcs[ref.index]);
        if (imageName) void images.load(imageName).then(store.refresh);
        refreshNpcTileDefs(cell);
      }
      closeDialog();
      commitEdit(cell);
    },
    [dialog, images, store, refreshNpcTileDefs, closeDialog, commitEdit],
  );

  const removeFromDialog = useCallback(() => {
    if (dialog) remove(dialog.cell, dialog.ref);
    closeDialog();
  }, [dialog, remove, closeDialog]);

  const cancelDialog = useCallback(() => {
    if (dialog?.isNew) removeFromDialog();
    else closeDialog();
  }, [dialog, removeFromDialog, closeDialog]);

  return {
    selection,
    select,
    clearSelection,
    add,
    edit,
    remove,
    removeSelected,
    duplicate,
    move,
    dialog,
    saveDialog,
    removeFromDialog,
    cancelDialog,
    closeDialog,
  };
}
