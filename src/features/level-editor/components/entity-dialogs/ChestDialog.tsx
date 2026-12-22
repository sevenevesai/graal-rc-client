import { useState } from 'react';
import { DEFAULT_CHEST_ITEM } from '../../level/nw';
import type { Chest } from '../../level/types';
import { EntityDialogFrame, parseWholeNumber, TextField, type EntityFormProps } from './fields';

export function ChestDialog({ entity, onSave, onDelete, onCancel }: EntityFormProps<Chest>) {
  const [x, setX] = useState(String(entity.x));
  const [y, setY] = useState(String(entity.y));
  const [item, setItem] = useState(entity.item || DEFAULT_CHEST_ITEM);
  const [signIndex, setSignIndex] = useState(String(entity.signIndex));

  const save = () =>
    onSave({
      x: parseWholeNumber(x),
      y: parseWholeNumber(y),
      item: item.trim() || DEFAULT_CHEST_ITEM,
      signIndex: parseWholeNumber(signIndex),
    });

  return (
    <EntityDialogFrame title="Edit chest" onSave={save} onDelete={onDelete} onCancel={onCancel}>
      <div className="p-4 space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="X (tiles)" value={x} onChange={setX} />
          <TextField label="Y (tiles)" value={y} onChange={setY} />
        </div>
        <TextField
          label="Item"
          value={item}
          onChange={setItem}
          placeholder={DEFAULT_CHEST_ITEM}
          autoFocus
        />
        <TextField
          label="Sign index"
          hint="Index of sign to display when opened"
          value={signIndex}
          onChange={setSignIndex}
        />
      </div>
    </EntityDialogFrame>
  );
}
