import { inReadingOrder, type CellMap } from '../level/cells';
import { Icon } from './Icon';

interface CellsTabProps {
  cells: CellMap;
  focusedKey: string | undefined;
  dirtyCount: number;
  onPick: (key: string) => void;
}

/** The loaded levels of the map. Clicking one moves the view to it. */
export function CellsTab({ cells, focusedKey, dirtyCount, onPick }: CellsTabProps) {
  return (
    <>
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <span className="font-medium text-sm">Stitched cells</span>
        <span className="text-slate-500 text-xs">
          {cells.size}
          {dirtyCount > 0 && ` · ${dirtyCount} dirty`}
        </span>
      </div>
      <div className="flex-1 overflow-auto">
        {inReadingOrder(cells.values()).map((cell) => (
          <button
            key={cell.key}
            onClick={() => onPick(cell.key)}
            className={`w-full px-3 py-1.5 text-left border-b border-slate-800 flex items-center gap-2 ${
              cell.key === focusedKey ? 'bg-emerald-600/15' : 'hover:bg-slate-800/50'
            }`}
          >
            <span className="text-xs text-slate-500 tabular-nums w-12">
              {cell.gridX},{cell.gridY}
            </span>
            <span className="text-sm flex-1 truncate">{cell.key}</span>
            {cell.isDirty && (
              <span className="w-2 h-2 rounded-full bg-amber-400" title="Unsaved edits" />
            )}
            {cell.loadError !== null && (
              <span title={cell.loadError}>
                <Icon name="error_outline" className="text-base text-red-400" />
              </span>
            )}
          </button>
        ))}
        {cells.size === 0 && <div className="p-4 text-slate-500 text-sm">No level open.</div>}
      </div>
    </>
  );
}
