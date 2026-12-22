import type { Brush } from '../level/brush';
import type { StitchedCell } from '../level/cells';
import type { BaseTileset } from '../tileset/load-base-tileset';
import { TilesetPicker } from './TilesetPicker';

interface TilesetTabProps {
  /** Null while it loads. */
  base: BaseTileset | null;
  focusedCell: StitchedCell | null;
  brush: Brush;
  onPick: (brush: Brush) => void;
}

export function TilesetTab({ base, focusedCell, brush, onPick }: TilesetTabProps) {
  const overrides = focusedCell?.appliedTileDefs ?? 0;
  return (
    <>
      <div className="px-2 py-1.5 text-xs text-slate-400 border-b border-slate-800 flex items-center justify-between gap-2">
        <span className="shrink-0">
          Tileset · brush {brush.width}×{brush.height}
        </span>
        {base && (
          <span
            className="text-slate-600 flex items-center gap-1 min-w-0"
            title={`${base.name} (from: ${base.origin})`}
          >
            <span className="truncate">{base.name}</span>
            {overrides > 0 && (
              <span
                className="text-emerald-500"
                title={`${overrides} tile def override${overrides === 1 ? '' : 's'}`}
              >
                +{overrides}
              </span>
            )}
          </span>
        )}
      </div>
      {base?.origin === 'placeholder' && (
        <div className="px-2 py-1.5 text-xs text-amber-300 bg-amber-900/20 border-b border-slate-800">
          No tileset found. Add one under TileDefs and star it (★).
        </div>
      )}
      <div className="flex-1 overflow-scroll bg-slate-950 min-h-0">
        {base ? (
          <TilesetPicker tileset={focusedCell?.tileset ?? base.image} onPick={onPick} />
        ) : (
          <div className="p-4 text-slate-500 text-sm">Loading tileset…</div>
        )}
      </div>
    </>
  );
}
