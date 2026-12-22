import { useState, type KeyboardEvent } from 'react';
import type { CustomCommand } from './command-storage';

interface CustomCommandEditorProps {
  /** The command being changed; omitted to create one. */
  readonly initial?: CustomCommand;
  readonly onSave: (command: CustomCommand) => void;
  readonly onCancel: () => void;
}

const LABEL_CLASS = 'text-[10px] font-medium text-theme-muted uppercase';
const INPUT_CLASS =
  'w-full mt-0.5 px-2 py-1.5 text-sm bg-surface-light dark:bg-surface-dark border border-input-light dark:border-input-dark rounded focus:outline-none focus:ring-1 focus:ring-primary/50 text-theme-text';

export function CustomCommandEditor({ initial, onSave, onCancel }: CustomCommandEditorProps) {
  const [label, setLabel] = useState(initial?.label ?? '');
  const [command, setCommand] = useState(initial?.command ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const isComplete = label.trim() !== '' && command.trim() !== '';

  const save = () => {
    if (!isComplete) return;
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      label: label.trim(),
      command: command.trim(),
      description: description.trim(),
    });
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') {
      // Marks the key as handled, so the dialog around this form stays open.
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div
      className="border border-primary/40 rounded-lg bg-primary/5 dark:bg-primary/10 p-3 space-y-2"
      onKeyDown={handleKeyDown}
    >
      <div className="flex gap-2">
        <label className="flex-1">
          <span className={LABEL_CLASS}>Label</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Reload Scripts"
            className={INPUT_CLASS}
            autoFocus
          />
        </label>
        <label className="flex-[2]">
          <span className={LABEL_CLASS}>Command</span>
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="e.g. /npc reloadscripts"
            className={`${INPUT_CLASS} font-mono`}
          />
        </label>
      </div>
      <label className="block">
        <span className={LABEL_CLASS}>Description (optional)</span>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does this command do?"
          className={INPUT_CLASS}
        />
      </label>
      <div className="flex items-center justify-between pt-1">
        <span className="text-[10px] text-gray-400 dark:text-slate-500">Ctrl+Enter to save</span>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1 text-xs rounded border border-input-light dark:border-input-dark text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!isComplete}
            className="px-3 py-1 text-xs rounded bg-primary text-white hover:bg-primary-dark transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {initial ? 'Update' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
}
