import { useState } from 'react';
import type { Link } from '../../level/types';
import { EntityDialogFrame, parseWholeNumber, TextField, type EntityFormProps } from './fields';

export function LinkDialog({ entity, onSave, onDelete, onCancel }: EntityFormProps<Link>) {
  const [dest, setDest] = useState(entity.dest);
  const [x, setX] = useState(String(entity.x));
  const [y, setY] = useState(String(entity.y));
  const [width, setWidth] = useState(String(entity.width));
  const [height, setHeight] = useState(String(entity.height));
  const [destx, setDestx] = useState(entity.destx);
  const [desty, setDesty] = useState(entity.desty);

  const save = () =>
    onSave({
      dest: dest.trim() || 'unknown.nw',
      x: parseWholeNumber(x),
      y: parseWholeNumber(y),
      width: parseWholeNumber(width, 1),
      height: parseWholeNumber(height, 1),
      destx: destx.trim() || 'playerx',
      desty: desty.trim() || 'playery',
    });

  return (
    <EntityDialogFrame title="Edit link" onSave={save} onDelete={onDelete} onCancel={onCancel}>
      <div className="p-4 space-y-3 text-sm">
        <TextField
          label="Destination level"
          value={dest}
          onChange={setDest}
          placeholder="other.nw"
          autoFocus
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="X (tiles)" value={x} onChange={setX} />
          <TextField label="Y (tiles)" value={y} onChange={setY} />
          <TextField label="Width" value={width} onChange={setWidth} />
          <TextField label="Height" value={height} onChange={setHeight} />
          <TextField label="Dest X" hint="e.g. playerx, 30" value={destx} onChange={setDestx} />
          <TextField label="Dest Y" hint="e.g. playery, 22" value={desty} onChange={setDesty} />
        </div>
      </div>
    </EntityDialogFrame>
  );
}
