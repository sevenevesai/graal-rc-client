import type { StitchedCell } from '../level/cells';
import { Icon } from './Icon';

interface EditorHeaderProps {
  focusedCell: StitchedCell | null;
  cellCount: number;
  dirtyCount: number;
  isSaving: boolean;
  onBack: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExport: () => void;
  onReload: () => void;
}

const OUTLINED_BUTTON =
  'h-8 flex items-center gap-1 rounded-md border border-slate-700 hover:bg-slate-800 text-sm disabled:opacity-40';

export function EditorHeader(props: EditorHeaderProps) {
  const { focusedCell, cellCount, dirtyCount, isSaving } = props;
  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900">
      <button
        onClick={props.onBack}
        title="Back"
        className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-800"
      >
        <Icon name="arrow_back" className="text-lg" />
      </button>
      <Icon name="map" className="text-teal-400" />
      <span className="font-medium">Level Editor</span>
      <span className="text-slate-500 text-sm truncate max-w-[280px]">
        {focusedCell?.path ?? 'No level loaded'}
        {focusedCell?.isDirty && ' •'}
      </span>
      {cellCount > 1 && (
        <span className="text-slate-600 text-xs ml-2" title="Stitched cells loaded">
          · {cellCount} cells{dirtyCount > 0 && ` · ${dirtyCount} dirty`}
        </span>
      )}
      <div className="flex-1" />
      <button onClick={props.onOpen} className={`px-3 ${OUTLINED_BUTTON}`}>
        <Icon name="folder_open" /> Open
      </button>
      <button
        onClick={props.onSave}
        disabled={!focusedCell || isSaving}
        className="px-3 h-8 flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-sm"
      >
        <Icon name={isSaving ? 'hourglass_empty' : 'save'} />
        {isSaving ? 'Saving…' : 'Save'}
      </button>
      <button
        onClick={props.onExport}
        disabled={!focusedCell}
        title="Export visible layers as PNG"
        className={`px-2 ${OUTLINED_BUTTON}`}
      >
        <Icon name="image" />
      </button>
      <button
        onClick={props.onReload}
        disabled={!focusedCell}
        title="Reload level from server (discards local edits)"
        className={`px-2 ${OUTLINED_BUTTON}`}
      >
        <Icon name="refresh" />
      </button>
    </div>
  );
}
