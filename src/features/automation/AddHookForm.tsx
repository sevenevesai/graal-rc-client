import React, { useRef, useState } from 'react';
import type { HookEventName } from '../../../shared/automation';
import { CommandWarning } from './CommandWarning';
import { EventPicker } from './EventPicker';
import { variableReference } from './hook-variables';
import { VariableList } from './VariableList';

interface AddHookFormProps {
  onAdd: (event: HookEventName, command: string) => void;
}

export const AddHookForm: React.FC<AddHookFormProps> = ({ onAdd }) => {
  const [event, setEvent] = useState<HookEventName>('onConnected');
  const [command, setCommand] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const add = () => {
    if (!command.trim()) return;
    onAdd(event, command.trim());
    setCommand('');
  };

  const insertVariable = (name: string) => {
    const reference = variableReference(name);
    const input = inputRef.current;
    const start = input?.selectionStart ?? command.length;
    const end = input?.selectionEnd ?? start;
    setCommand(command.slice(0, start) + reference + command.slice(end));
    // React moves the cursor to the end when it writes the new value, so it is placed afterwards.
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + reference.length, start + reference.length);
    });
  };

  return (
    <div className="px-4 py-3 bg-surface-light dark:bg-surface-dark/50 border-t border-theme-border">
      <div className="flex gap-2">
        <EventPicker value={event} onChange={setEvent} />
        <input
          ref={inputRef}
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Shell command..."
          className="flex-1 px-3 py-1.5 text-sm font-mono rounded-lg border border-input-light dark:border-input-dark bg-surface-light dark:bg-surface-dark text-theme-text placeholder:text-slate-300 dark:placeholder:text-slate-600 placeholder:font-sans focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
        />
        <button
          onClick={add}
          disabled={!command.trim()}
          className="px-3 py-1.5 text-sm font-medium rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Add
        </button>
      </div>
      <CommandWarning command={command} />
      <VariableList event={event} onInsert={insertVariable} />
    </div>
  );
};
