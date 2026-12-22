import { useEffect, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import { Icon } from '../components/Icon';
import { ModalFrame } from '../components/ModalFrame';
import { errorText } from '../hooks/error-text';
import type { TileDefScriptKind } from '../tileset/weapon-tile-defs-config';

const KINDS = {
  weapon: { plural: 'weapons', tab: 'Weapons', icon: 'build', iconColor: 'text-emerald-400/60' },
  class: { plural: 'classes', tab: 'Classes', icon: 'data_object', iconColor: 'text-sky-400/60' },
} as const;

async function listScripts(kind: TileDefScriptKind): Promise<string[]> {
  if (kind === 'class') {
    const result = await invoke('get-class-list');
    if (!result.success) throw new Error(result.error);
    return result.classes;
  }
  const result = await invoke('get-weapon-list');
  if (!result.success) throw new Error(result.error);
  return result.weapons;
}

interface ScriptPickerDialogProps {
  initialKind: TileDefScriptKind;
  onPick: (kind: TileDefScriptKind, name: string) => void;
  onClose: () => void;
}

export function ScriptPickerDialog({ initialKind, onPick, onClose }: ScriptPickerDialogProps) {
  const [kind, setKind] = useState(initialKind);
  /** Null while the list loads. */
  const [names, setNames] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setNames(null);
    setError(null);
    listScripts(kind)
      .then((listed) => {
        if (isCurrent) setNames(listed);
      })
      .catch((listError: unknown) => {
        if (isCurrent) setError(errorText(listError));
      });
    return () => {
      isCurrent = false;
    };
  }, [kind]);

  const matches = names
    ?.filter((name) => name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  return (
    <ModalFrame
      icon="menu_book"
      iconClassName="text-emerald-400"
      title={`Pick a ${kind}`}
      subtitle={names ? `${names.length} ${KINDS[kind].plural}` : ''}
      size="w-[420px] max-h-[70vh]"
      onClose={onClose}
    >
      <div className="px-3 pt-2 flex items-center gap-1 border-b border-slate-800">
        {(['weapon', 'class'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setKind(tab)}
            className={`px-3 py-1 text-xs rounded-t border-b-2 ${
              tab === kind
                ? 'border-emerald-500 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {KINDS[tab].tab}
          </button>
        ))}
      </div>
      <div className="px-3 py-2 border-b border-slate-800">
        <input
          type="text"
          autoFocus
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter…"
          className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-700 rounded text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-700"
        />
      </div>
      <div className="flex-1 overflow-auto">
        {!matches && !error && <div className="p-4 text-slate-500 text-sm">Loading…</div>}
        {error && <div className="p-4 text-amber-400 text-sm">{error}</div>}
        {matches?.length === 0 && <div className="p-4 text-slate-500 text-sm">No matches.</div>}
        {matches?.map((name) => (
          <button
            key={name}
            onClick={() => onPick(kind, name)}
            className="w-full text-left px-4 py-1.5 hover:bg-slate-800 text-sm flex items-center gap-2"
          >
            <Icon name={KINDS[kind].icon} className={`text-base ${KINDS[kind].iconColor}`} />
            <span className="truncate">{name}</span>
          </button>
        ))}
      </div>
    </ModalFrame>
  );
}
