import { useState } from 'react';
import { CommandRow } from './CommandRow';
import { CommandSection } from './CommandSection';
import type { CustomCommand } from './command-storage';
import { CustomCommandEditor } from './CustomCommandEditor';

interface CustomCommandsSectionProps {
  readonly serverName: string;
  readonly commands: readonly CustomCommand[];
  readonly isFavorite: (id: string) => boolean;
  readonly onToggleFavorite: (id: string) => void;
  readonly onSave: (command: CustomCommand) => void;
  readonly onDelete: (id: string) => void;
}

const NEW_COMMAND = 'new';
const ICON_BUTTON_CLASS =
  'w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:bg-hover-light dark:hover:bg-hover-dark transition-colors opacity-0 group-hover:opacity-100';

export function CustomCommandsSection({
  serverName,
  commands,
  isFavorite,
  onToggleFavorite,
  onSave,
  onDelete,
}: CustomCommandsSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const save = (command: CustomCommand) => {
    onSave(command);
    setEditingId(null);
  };
  const stopEditing = () => setEditingId(null);

  const actions = ({ id }: CustomCommand) => (
    <>
      <button
        onClick={() => setEditingId(id)}
        className={`${ICON_BUTTON_CLASS} hover:text-primary`}
        title="Edit"
      >
        <span className="material-icons-round text-sm">edit</span>
      </button>
      {deletingId === id ? (
        <>
          <button
            onClick={() => onDelete(id)}
            className="px-1.5 py-0.5 text-[10px] rounded bg-danger text-white transition-colors"
          >
            Delete
          </button>
          <button
            onClick={() => setDeletingId(null)}
            className="px-1.5 py-0.5 text-[10px] rounded border border-input-light dark:border-input-dark text-gray-500 hover:bg-hover-light dark:hover:bg-hover-dark transition-colors"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          onClick={() => setDeletingId(id)}
          className={`${ICON_BUTTON_CLASS} hover:text-danger`}
          title="Delete"
        >
          <span className="material-icons-round text-sm">delete</span>
        </button>
      )}
    </>
  );

  return (
    <CommandSection
      id="custom"
      icon="build"
      iconColor="text-emerald-500"
      title="Custom Commands"
      count={commands.length}
      badge={serverName}
      action={
        editingId !== NEW_COMMAND && (
          <button
            onClick={() => setEditingId(NEW_COMMAND)}
            className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border border-dashed border-emerald-400 dark:border-emerald-600 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
          >
            <span className="material-icons-round text-xs">add</span>
            Add
          </button>
        )
      }
    >
      {editingId === NEW_COMMAND && <CustomCommandEditor onSave={save} onCancel={stopEditing} />}

      {commands.length === 0 && editingId !== NEW_COMMAND && (
        <div className="text-center py-4 text-gray-400 dark:text-slate-500">
          <p className="text-xs">No custom commands yet</p>
          <button
            onClick={() => setEditingId(NEW_COMMAND)}
            className="mt-1 text-xs text-primary hover:underline"
          >
            Create your first command
          </button>
        </div>
      )}

      {commands.map((command) =>
        editingId === command.id ? (
          <CustomCommandEditor
            key={command.id}
            initial={command}
            onSave={save}
            onCancel={stopEditing}
          />
        ) : (
          <CommandRow
            key={command.id}
            command={command.command}
            description={command.description || command.label}
            isFavorite={isFavorite(command.id)}
            isExpanded={expandedId === command.id}
            onToggleExpand={() => setExpandedId(expandedId === command.id ? null : command.id)}
            onToggleFavorite={() => onToggleFavorite(command.id)}
            actions={actions(command)}
          />
        ),
      )}
    </CommandSection>
  );
}
