import { useState } from 'react';
import type { Sign } from '../../level/types';
import {
  EntityDialogFrame,
  Field,
  inputClassName,
  parseWholeNumber,
  TextField,
  type EntityFormProps,
} from './fields';

export function SignDialog({ entity, onSave, onDelete, onCancel }: EntityFormProps<Sign>) {
  const [x, setX] = useState(String(entity.x));
  const [y, setY] = useState(String(entity.y));
  const [text, setText] = useState(entity.text.replaceAll('\r\n', '\n'));

  const save = () =>
    onSave({
      x: parseWholeNumber(x),
      y: parseWholeNumber(y),
      text: text.replaceAll('\n', '\r\n'),
    });

  return (
    <EntityDialogFrame title="Edit sign" onSave={save} onDelete={onDelete} onCancel={onCancel}>
      <div className="p-4 space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="X (tiles)" value={x} onChange={setX} />
          <TextField label="Y (tiles)" value={y} onChange={setY} />
        </div>
        <Field label="Sign text">
          <textarea
            className={`${inputClassName} h-48 font-mono text-xs leading-relaxed resize-none`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoFocus
          />
        </Field>
      </div>
    </EntityDialogFrame>
  );
}
