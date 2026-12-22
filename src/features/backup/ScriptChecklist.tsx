import type { ParsedNpc, ParsedScript } from '../../../shared/backup';
import { validNames } from './archive-selection';
import { toggled } from './backup-config';
import { SelectableList } from './RestoreDialogParts';

interface ScriptChecklistProps {
  label: string;
  scripts: readonly (ParsedScript | ParsedNpc)[];
  /** Names already on the server. */
  existing: readonly string[];
  selected: ReadonlySet<string>;
  onChange: (selected: ReadonlySet<string>) => void;
}

/** One kind of script in an archive. Renders nothing when the archive has none. */
export function ScriptChecklist(props: ScriptChecklistProps) {
  const { label, scripts, selected, onChange } = props;
  if (scripts.length === 0) return null;

  const existing = new Set(props.existing);
  const selectable = validNames(scripts);
  const isAllSelected = selectable.size > 0 && selected.size === selectable.size;
  return (
    <SelectableList
      title={`${label} (${scripts.length})`}
      summary={`${selected.size} selected`}
      isAllSelected={isAllSelected}
      onToggleAll={() => onChange(isAllSelected ? new Set() : selectable)}
    >
      <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-700">
        {scripts.map((script, index) => (
          <label
            key={`${script.name}-${index}`}
            className={`flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-slate-700/50 cursor-pointer ${
              script.isValid ? '' : 'opacity-50'
            }`}
          >
            <input
              type="checkbox"
              checked={selected.has(script.name)}
              disabled={!script.isValid}
              onChange={() => onChange(toggled(selected, script.name))}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <span className="flex-1 text-sm text-theme-text truncate">
              {script.name}
              {'id' in script && (
                <span className="text-gray-400 dark:text-gray-500 ml-2">
                  ({script.type}, ID: {script.id === -1 ? 'auto' : script.id})
                </span>
              )}
            </span>
            {existing.has(script.name) && (
              <span className="text-xs px-2 py-0.5 rounded bg-info/20 text-info">exists</span>
            )}
          </label>
        ))}
      </div>
    </SelectableList>
  );
}
