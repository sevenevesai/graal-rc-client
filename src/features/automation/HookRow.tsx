import React, { useState } from 'react';
import { CommandWarning } from './CommandWarning';
import { EventBadge } from './EventBadge';
import type { HookEntry } from './hook-entries';

interface HookRowProps {
  entry: HookEntry;
  isEditing: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onSave: (command: string) => void;
  onCancel: () => void;
}

/** One hook, as text or as an input. */
export const HookRow: React.FC<HookRowProps> = ({
  entry,
  isEditing,
  onEdit,
  onRemove,
  onSave,
  onCancel,
}) => (
  <div className="px-4 py-2.5 flex items-center gap-3 group hover:bg-slate-50 dark:hover:bg-slate-800/50">
    <EventBadge event={entry.event} />
    {isEditing ? (
      <CommandEditor initialCommand={entry.command} onSave={onSave} onCancel={onCancel} />
    ) : (
      <>
        <code className="flex-1 text-sm font-mono text-theme-muted truncate" title={entry.command}>
          {entry.command}
        </code>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onEdit}
            className="p-1 text-slate-400 hover:text-indigo-500 rounded"
            title="Edit"
          >
            <span className="material-icons-round" style={{ fontSize: '16px' }}>
              edit
            </span>
          </button>
          <button
            onClick={onRemove}
            className="p-1 text-slate-400 hover:text-danger rounded"
            title="Remove"
          >
            <span className="material-icons-round" style={{ fontSize: '16px' }}>
              delete
            </span>
          </button>
        </div>
      </>
    )}
  </div>
);

interface CommandEditorProps {
  initialCommand: string;
  onSave: (command: string) => void;
  onCancel: () => void;
}

const CommandEditor: React.FC<CommandEditorProps> = ({ initialCommand, onSave, onCancel }) => {
  const [command, setCommand] = useState(initialCommand);
  const save = () => {
    if (command.trim()) onSave(command.trim());
  };
  return (
    <div className="flex-1">
      <div className="flex gap-2">
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') onCancel();
          }}
          className="flex-1 px-2 py-1 text-sm font-mono rounded border border-indigo-300 dark:border-indigo-600 bg-surface-light dark:bg-surface-dark text-theme-text focus:ring-1 focus:ring-indigo-500"
          autoFocus
        />
        <button onClick={save} className="text-success hover:text-success">
          <span className="material-icons-round" style={{ fontSize: '18px' }}>
            check
          </span>
        </button>
        <button onClick={onCancel} className="text-slate-400 hover:text-slate-600">
          <span className="material-icons-round" style={{ fontSize: '18px' }}>
            close
          </span>
        </button>
      </div>
      <CommandWarning command={command} />
    </div>
  );
};
