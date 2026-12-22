import { Icon } from '../components/Icon';
import { TILE_PX } from '../level/types';
import { TILE_DEF_TYPE } from '../tileset/tile-defs';
import { snapToTile, type OverlayEntry } from '../tileset/tile-def-overlay';

const TYPE_OPTIONS = Object.entries(TILE_DEF_TYPE).map(([name, value]) => ({
  value,
  label: `${name} (${value})`,
}));

const INPUT = 'px-1 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-200 text-[11px]';

interface OverlayListProps {
  overlays: OverlayEntry[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (id: string, change: Partial<OverlayEntry>) => void;
  onRemove: (id: string) => void;
}

export function OverlayList(props: OverlayListProps) {
  const { overlays, selectedId, onSelect, onChange, onRemove } = props;
  return (
    <>
      <div className="px-2 py-1 border-b border-slate-800">
        <span className="text-xs text-slate-400 font-medium">Overlays ({overlays.length})</span>
      </div>
      <div className="flex-1 overflow-auto min-h-0">
        {overlays.length === 0 && (
          <div className="px-3 py-3 text-xs text-slate-600 italic">
            Select a library image and click &quot;Place on Tileset&quot; to add overlays.
          </div>
        )}
        {overlays.map((overlay) => {
          const isSelected = overlay.id === selectedId;
          return (
            <OverlayRow
              key={overlay.id}
              overlay={overlay}
              isSelected={isSelected}
              onSelect={() => onSelect(isSelected ? null : overlay.id)}
              onChange={(change) => onChange(overlay.id, change)}
              onRemove={() => onRemove(overlay.id)}
            />
          );
        })}
      </div>
    </>
  );
}

interface OverlayRowProps {
  overlay: OverlayEntry;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (change: Partial<OverlayEntry>) => void;
  onRemove: () => void;
}

function OverlayRow({ overlay, isSelected, onSelect, onChange, onRemove }: OverlayRowProps) {
  return (
    <div
      className={`px-2 py-1.5 border-b border-slate-800 ${
        isSelected ? 'bg-emerald-600/10' : 'hover:bg-slate-800/50'
      }`}
    >
      <div className="flex items-center gap-1.5 cursor-pointer" onClick={onSelect}>
        <span className="text-xs text-slate-300 truncate flex-1">{overlay.image}</span>
        <button
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="text-slate-500 hover:text-red-400"
          title="Remove overlay"
        >
          <Icon name="delete" className="text-sm" />
        </button>
      </div>
      <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
        <PositionInput label="X" value={overlay.x} onChange={(x) => onChange({ x })} />
        <PositionInput label="Y" value={overlay.y} onChange={(y) => onChange({ y })} />
        <select
          value={overlay.type}
          onChange={(event) => onChange({ type: Number(event.target.value) })}
          className={INPUT}
        >
          {TYPE_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
        Prefix
        <input
          value={overlay.prefix}
          onChange={(event) => onChange({ prefix: event.target.value })}
          placeholder="level_prefix"
          className={`flex-1 min-w-0 ${INPUT}`}
        />
      </label>
    </div>
  );
}

interface PositionInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

function PositionInput({ label, value, onChange }: PositionInputProps) {
  return (
    <label className="flex items-center gap-1">
      {label}
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(snapToTile(Number(event.target.value) || 0))}
        className={`w-14 ${INPUT}`}
        step={TILE_PX}
      />
    </label>
  );
}
