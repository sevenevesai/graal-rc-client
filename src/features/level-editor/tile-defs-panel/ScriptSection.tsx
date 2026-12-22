import { useState } from 'react';
import { Icon } from '../components/Icon';
import { errorText } from '../hooks/error-text';
import { loadTileDefScript } from '../tileset/load-tile-def-script';
import type { TileDefScriptKind, WeaponTileDefsConfig } from '../tileset/weapon-tile-defs-config';
import { ScriptPickerDialog } from './ScriptPickerDialog';

const MAX_SHOWN_WARNINGS = 50;

const SMALL_BUTTON =
  'px-1 py-0.5 text-[11px] rounded border flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed';

interface ScriptSectionProps {
  script: WeaponTileDefsConfig | null;
  onChange: (script: WeaponTileDefsConfig | null) => void;
  isNcConnected: boolean;
}

/** Chooses the weapon or class whose script defines this server's tilesets. */
export function ScriptSection({ script, onChange, isNcConnected }: ScriptSectionProps) {
  const [name, setName] = useState(script?.weaponName ?? '');
  const [kind, setKind] = useState<TileDefScriptKind>(script?.kind ?? 'weapon');
  const [isLoading, setIsLoading] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (scriptKind: TileDefScriptKind, scriptName: string) => {
    if (!scriptName.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      onChange(await loadTileDefScript(scriptKind, scriptName.trim(), script?.flagState));
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setIsLoading(false);
    }
  };

  const forget = () => {
    onChange(null);
    setName('');
    setError(null);
  };

  return (
    <div className="px-2 py-1.5 border-b border-slate-800 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-slate-400 font-medium">Script TileDefs</span>
        {script && (
          <span
            className="text-[10px] text-emerald-400 truncate"
            title={`${script.defs.length} defs from ${script.kind ?? 'weapon'} ${script.weaponName}`}
          >
            ✓ {script.defs.length} defs · {script.kind ?? 'weapon'}
          </span>
        )}
      </div>
      <KindToggle kind={kind} onChange={setKind} />
      <div className="flex gap-1">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void load(kind, name);
          }}
          placeholder={`${kind} name`}
          className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-slate-800 border border-slate-700 rounded text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-700"
        />
        <button
          onClick={() => setIsPicking(true)}
          disabled={!isNcConnected}
          title={
            isNcConnected ? 'Browse weapons / classes' : 'NC must be connected to list scripts'
          }
          className={`${SMALL_BUTTON} border-slate-700 text-slate-300 hover:bg-slate-800`}
        >
          <Icon name="menu_book" className="text-sm" />
        </button>
        <button
          onClick={() => void load(kind, name)}
          disabled={!isNcConnected || !name.trim() || isLoading}
          title={
            isNcConnected ? `Fetch + parse this ${kind}` : 'NC must be connected to fetch scripts'
          }
          className={`${SMALL_BUTTON} border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/30`}
        >
          <Icon name={isLoading ? 'hourglass_empty' : 'download'} className="text-sm" />
          {script ? 'Refresh' : 'Load'}
        </button>
        {script && (
          <button
            onClick={forget}
            title={`Forget this ${script.kind ?? 'weapon'}'s tile-defs for this server`}
            className={`${SMALL_BUTTON} border-slate-700 text-slate-400 hover:bg-slate-800`}
          >
            <Icon name="delete" className="text-sm" />
          </button>
        )}
      </div>
      {script && <FlagToggles script={script} onChange={onChange} />}
      {error && (
        <div className="text-[10px] text-red-400 truncate" title={error}>
          {error}
        </div>
      )}
      {script && <Warnings warnings={script.warnings} />}
      {isPicking && (
        <ScriptPickerDialog
          initialKind={kind}
          onPick={(pickedKind, pickedName) => {
            setIsPicking(false);
            setKind(pickedKind);
            setName(pickedName);
            void load(pickedKind, pickedName);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  );
}

interface KindToggleProps {
  kind: TileDefScriptKind;
  onChange: (kind: TileDefScriptKind) => void;
}

function KindToggle({ kind, onChange }: KindToggleProps) {
  const button = (value: TileDefScriptKind, label: string) => (
    <button
      onClick={() => onChange(value)}
      className={`flex-1 px-2 py-0.5 rounded ${
        kind === value ? 'bg-emerald-600/20 text-emerald-300' : 'text-slate-400 hover:bg-slate-800'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex items-center gap-0.5 text-[10px] bg-slate-950 border border-slate-800 rounded p-0.5">
      {button('weapon', 'Weapon')}
      {button('class', 'Class')}
    </div>
  );
}

interface FlagTogglesProps {
  script: WeaponTileDefsConfig;
  onChange: (script: WeaponTileDefsConfig) => void;
}

function FlagToggles({ script, onChange }: FlagTogglesProps) {
  if (!script.flags?.length) return null;
  return (
    <div className="space-y-1">
      <div
        className="text-[10px] text-slate-500"
        title="Server conditions the script branches on (e.g. season flags). Toggle to preview that variant."
      >
        Conditions
      </div>
      <div className="flex flex-wrap gap-1">
        {script.flags.map((flag) => {
          const isOn = script.flagState?.[flag] ?? false;
          return (
            <button
              key={flag}
              onClick={() =>
                onChange({ ...script, flagState: { ...script.flagState, [flag]: !isOn } })
              }
              className={`px-2 py-0.5 text-[10px] rounded border ${
                isOn
                  ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                  : 'border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
              title={`${isOn ? 'Disable' : 'Enable'} "${flag}" for tileset preview`}
            >
              {flag}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  return (
    <details className="text-[10px] text-slate-500">
      <summary className="cursor-pointer hover:text-slate-300">
        {warnings.length} parse warning{warnings.length === 1 ? '' : 's'}
      </summary>
      <div className="mt-1 max-h-24 overflow-auto bg-slate-950 border border-slate-800 rounded p-1 font-mono text-[10px] text-slate-400">
        {warnings.slice(0, MAX_SHOWN_WARNINGS).map((warning, index) => (
          <div key={index} className="truncate" title={warning}>
            {warning}
          </div>
        ))}
      </div>
    </details>
  );
}
