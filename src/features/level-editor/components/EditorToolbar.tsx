import type { ReactNode } from 'react';
import type { Tool, useTileEditing } from '../hooks/use-tile-editing';
import type { EntityVisibility } from '../render/entity-geometry';
import { Icon } from './Icon';

const TOOLS: { id: Tool; icon: string; label: string }[] = [
  { id: 'paint', icon: 'brush', label: 'Paint (B) — right-click to apply' },
  { id: 'fill', icon: 'format_color_fill', label: 'Flood fill (G) — right-click to apply' },
  { id: 'erase', icon: 'layers_clear', label: 'Erase (E) — right-click to apply' },
];

interface EditorToolbarProps {
  tiles: ReturnType<typeof useTileEditing>;
  /** World tile under the cursor. */
  cursorTile: { x: number; y: number } | null;
  showGrid: boolean;
  onShowGridChange: (show: boolean) => void;
  visibility: EntityVisibility;
  onVisibilityChange: (visibility: EntityVisibility) => void;
}

export function EditorToolbar(props: EditorToolbarProps) {
  const { tiles, cursorTile, showGrid, onShowGridChange, visibility, onVisibilityChange } = props;
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-800 bg-slate-900/80">
      {TOOLS.map(({ id, icon, label }) => (
        <ToolbarButton
          key={id}
          icon={icon}
          title={label}
          isActive={tiles.tool === id}
          onClick={() => tiles.setTool(id)}
        />
      ))}
      <Separator />
      <ToolbarButton
        icon="swap_horiz"
        title="Flip brush horizontally (F)"
        onClick={() => tiles.flip('horizontal')}
      />
      <ToolbarButton
        icon="swap_vert"
        title="Flip brush vertically (Shift+F)"
        onClick={() => tiles.flip('vertical')}
      />
      <Separator />
      <ToolbarButton
        icon="undo"
        title="Undo (Ctrl+Z)"
        disabled={!tiles.history.canUndo}
        onClick={tiles.undo}
      />
      <ToolbarButton
        icon="redo"
        title="Redo (Ctrl+Y)"
        disabled={!tiles.history.canRedo}
        onClick={tiles.redo}
      />
      <span className="ml-2 text-xs text-slate-500">
        brush {tiles.brush.width}×{tiles.brush.height}
      </span>
      {cursorTile && (
        <span className="ml-2 text-xs text-slate-400 tabular-nums">
          {cursorTile.x},{cursorTile.y}
        </span>
      )}
      <div className="flex-1" />
      <Toggle checked={showGrid} onChange={onShowGridChange}>
        grid
      </Toggle>
      <Toggle
        title="Render NPCs, signs, chests and baddies on top of layers"
        checked={visibility.others}
        onChange={(others) => onVisibilityChange({ ...visibility, others })}
      >
        entities
      </Toggle>
      <Toggle
        title="Render level links (warp zones) — toggle off to view tiles under links"
        checked={visibility.links}
        onChange={(links) => onVisibilityChange({ ...visibility, links })}
      >
        links
      </Toggle>
    </div>
  );
}

function Separator() {
  return <div className="w-px h-6 bg-slate-700 mx-1" />;
}

interface ToolbarButtonProps {
  icon: string;
  title: string;
  isActive?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolbarButton({ icon, title, isActive, disabled, onClick }: ToolbarButtonProps) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`w-8 h-8 flex items-center justify-center rounded-md border transition disabled:opacity-30 ${
        isActive
          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400'
          : 'border-slate-700 text-slate-400 hover:bg-slate-800'
      }`}
    >
      <Icon name={icon} className="text-lg" />
    </button>
  );
}

interface ToggleProps {
  title?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

function Toggle({ title, checked, onChange, children }: ToggleProps) {
  return (
    <label className="flex items-center gap-1 ml-2 text-xs cursor-pointer" title={title}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}
