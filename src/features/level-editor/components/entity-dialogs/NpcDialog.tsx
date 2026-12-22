import { useState } from 'react';
import type { EditorProps } from '@monaco-editor/react';
import { CodeEditor } from '../../../../editor/CodeEditor';
import { initializeGS2Editor } from '../../../../editor/setup';
import type { NpcData } from '../../level/types';
import { EntityDialogFrame, parseWholeNumber, TextField, type EntityFormProps } from './fields';

/** NPCs may stand outside the level, but the file format drops those that are far away. */
const MIN_POSITION = -64;

const EDITOR_OPTIONS: EditorProps['options'] = {
  minimap: { enabled: false },
  fontSize: 13,
  lineNumbers: 'on',
  tabSize: 4,
  scrollBeyondLastLine: false,
  wordWrap: 'off',
};

export function NpcDialog({ entity, onSave, onDelete, onCancel }: EntityFormProps<NpcData>) {
  const [image, setImage] = useState(entity.image);
  const [x, setX] = useState(String(entity.x));
  const [y, setY] = useState(String(entity.y));
  const [script, setScript] = useState(entity.script);

  const save = () =>
    onSave({
      image: image.trim(),
      x: parseWholeNumber(x, MIN_POSITION),
      y: parseWholeNumber(y, MIN_POSITION),
      script: script.replace(/\r?\n/g, '\r\n'),
    });

  return (
    <EntityDialogFrame
      title="Edit NPC"
      size="w-[760px] h-[640px]"
      onSave={save}
      onDelete={onDelete}
      onCancel={onCancel}
    >
      <div className="flex flex-col h-full">
        <div className="p-3 grid grid-cols-[1fr_120px_120px] gap-3 border-b border-slate-800 text-sm">
          <TextField
            label="Image (blank for none)"
            value={image || '-'}
            onChange={(value) => setImage(value === '-' ? '' : value)}
          />
          <TextField label="X (tiles)" value={x} onChange={setX} />
          <TextField label="Y (tiles)" value={y} onChange={setY} />
        </div>
        <div className="flex-1 min-h-0">
          <CodeEditor
            language="gs2"
            theme="gs2-dark"
            value={script}
            beforeMount={initializeGS2Editor}
            onChange={(value) => setScript(value ?? '')}
            options={EDITOR_OPTIONS}
          />
        </div>
      </div>
    </EntityDialogFrame>
  );
}
