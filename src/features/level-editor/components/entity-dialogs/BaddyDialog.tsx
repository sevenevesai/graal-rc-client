import { useState } from 'react';
import { BADDY_DIALOG_LINES } from '../../level/nw';
import type { Baddy } from '../../level/types';
import {
  EntityDialogFrame,
  Field,
  inputClassName,
  parseWholeNumber,
  TextField,
  type EntityFormProps,
} from './fields';

/** The position in this list is the type number in the level file. */
const BADDY_TYPES = [
  'Gray Soldier',
  'Blue Soldier',
  'Red Soldier',
  'Bow Soldier',
  'Swamp Soldier',
  'Frog',
  'Spider',
  'Golden Warrior',
  'Lizardon',
  'Dragon',
];

export function BaddyDialog({ entity, onSave, onDelete, onCancel }: EntityFormProps<Baddy>) {
  const [x, setX] = useState(String(entity.x));
  const [y, setY] = useState(String(entity.y));
  const [type, setType] = useState(entity.type);
  const [dialog, setDialog] = useState(() =>
    Array.from({ length: BADDY_DIALOG_LINES }, (_, line) => entity.dialog[line] ?? ''),
  );

  const save = () => onSave({ x: parseWholeNumber(x), y: parseWholeNumber(y), type, dialog });

  return (
    <EntityDialogFrame title="Edit baddy" onSave={save} onDelete={onDelete} onCancel={onCancel}>
      <div className="p-4 space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="X (tiles)" value={x} onChange={setX} />
          <TextField label="Y (tiles)" value={y} onChange={setY} />
        </div>
        <Field label="Type">
          <select
            className={inputClassName}
            value={type}
            onChange={(event) => setType(Number(event.target.value))}
          >
            {BADDY_TYPES.map((name, number) => (
              <option key={name} value={number}>
                {number}: {name}
              </option>
            ))}
          </select>
        </Field>
        {dialog.map((text, line) => (
          <TextField
            key={line}
            label={`Dialog line ${line + 1}`}
            value={text}
            onChange={(value) => setDialog((lines) => lines.with(line, value))}
          />
        ))}
      </div>
    </EntityDialogFrame>
  );
}
