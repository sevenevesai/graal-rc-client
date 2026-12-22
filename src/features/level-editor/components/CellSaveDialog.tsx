import { useState } from 'react';
import { inReadingOrder, type StitchedCell } from '../level/cells';
import { ModalButton, ModalFrame } from './ModalFrame';

interface CellSaveDialogProps {
  /** The cells with unsaved edits. */
  cells: StitchedCell[];
  focusedKey: string;
  onSave: (cells: StitchedCell[]) => void;
  onCancel: () => void;
}

/** Lets the user choose which edited levels of a map to upload. */
export function CellSaveDialog({ cells, focusedKey, onSave, onCancel }: CellSaveDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set([focusedKey]));
  const selected = cells.filter((cell) => selectedKeys.has(cell.key));
  const isAllSelected = selected.length === cells.length;

  const toggle = (key: string) => {
    const next = new Set(selectedKeys);
    if (!next.delete(key)) next.add(key);
    setSelectedKeys(next);
  };
  const toggleAll = () =>
    setSelectedKeys(new Set(isAllSelected ? [] : cells.map((cell) => cell.key)));

  return (
    <ModalFrame
      icon="save"
      iconClassName="text-emerald-400"
      title="Save modified levels"
      size="w-[420px] max-h-[70vh]"
      onClose={onCancel}
      footer={
        <>
          <div className="flex-1" />
          <ModalButton style="secondary" onClick={onCancel}>
            Cancel
          </ModalButton>
          <ModalButton
            style="primary"
            onClick={() => onSave(selected)}
            disabled={selected.length === 0}
          >
            Save {selected.length} level{selected.length === 1 ? '' : 's'}
          </ModalButton>
        </>
      }
    >
      <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <span>
          {cells.length} level{cells.length === 1 ? '' : 's'} with unsaved edits
        </span>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={isAllSelected} onChange={toggleAll} />
          Toggle all
        </label>
      </div>
      <div className="flex-1 overflow-auto">
        {inReadingOrder(cells).map((cell) => (
          <label
            key={cell.key}
            className={`w-full px-4 py-2 border-b border-slate-800 flex items-center gap-2 text-sm cursor-pointer ${
              selectedKeys.has(cell.key) ? 'bg-emerald-600/10' : 'hover:bg-slate-800/50'
            }`}
          >
            <input
              type="checkbox"
              checked={selectedKeys.has(cell.key)}
              onChange={() => toggle(cell.key)}
            />
            <span className="text-slate-500 text-xs tabular-nums w-12">
              {cell.gridX},{cell.gridY}
            </span>
            <span className="flex-1 truncate">{cell.key}</span>
            {cell.key === focusedKey && (
              <span className="text-[10px] text-emerald-400">focused</span>
            )}
          </label>
        ))}
      </div>
    </ModalFrame>
  );
}
