import { useMemo, useState } from 'react';
import type { ScriptGroup, ScriptNames } from '../../../shared/backup';
import { toggled, type BackupConfig } from './backup-config';
import { SCRIPT_GROUPS } from './script-groups';

type SelectedScripts = BackupConfig['selectedScripts'];

interface ScriptPickerProps {
  scripts: ScriptNames;
  selected: SelectedScripts;
  onChange: (selected: SelectedScripts) => void;
}

/** Searchable list for choosing individual scripts. */
export function ScriptPicker({ scripts, selected, onChange }: ScriptPickerProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ScriptGroup | 'all'>('all');

  const matches = useMemo(() => {
    const text = search.toLowerCase();
    return SCRIPT_GROUPS.filter(({ group }) => filter === 'all' || filter === group).flatMap(
      (style) =>
        scripts[style.group]
          .filter((name) => name.toLowerCase().includes(text))
          .map((name) => ({ ...style, name })),
    );
  }, [scripts, search, filter]);

  return (
    <div className="border border-theme-border rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 p-2 border-b border-theme-border bg-surface-light dark:bg-surface-dark">
        <div className="flex-1 relative">
          <span className="material-icons-round absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search scripts..."
            className="w-full pl-8 pr-3 py-1.5 text-sm bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value as ScriptGroup | 'all')}
          className="px-2 py-1.5 text-sm bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded focus:outline-none"
        >
          <option value="all">All Types</option>
          {SCRIPT_GROUPS.map(({ group, label }) => (
            <option key={group} value={group}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-64 overflow-auto">
        {matches.map(({ group, name, icon, textColor }, index) => (
          <label
            // Servers return duplicate NPC names, so the name alone is not unique.
            key={`${group}-${name}-${index}`}
            className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer border-b border-slate-100 dark:border-slate-800 last:border-0"
          >
            <input
              type="checkbox"
              checked={selected[group].has(name)}
              onChange={() => onChange({ ...selected, [group]: toggled(selected[group], name) })}
              className="w-4 h-4 rounded text-primary"
            />
            <span className={`material-icons-round text-sm ${textColor}`}>{icon}</span>
            <span className="text-sm truncate">{name}</span>
          </label>
        ))}
        {matches.length === 0 && (
          <div className="py-8 text-center text-slate-400 text-sm">No scripts found</div>
        )}
      </div>
    </div>
  );
}
