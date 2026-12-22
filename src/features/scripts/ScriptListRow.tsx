import type { MouseEvent } from 'react';

interface ScriptListRowProps {
  name: string;
  detail?: string;
  icon: string;
  color: string;
  topPx: number;
  heightPx: number;
  /** Shown in the editor right now. */
  isActive: boolean;
  /** Reached with the arrow keys or a click. */
  isSelected: boolean;
  isOpen: boolean;
  isModified: boolean;
  onClick: () => void;
  onDoubleClick: () => void;
  onContextMenu: (e: MouseEvent) => void;
}

export function ScriptListRow({
  name,
  detail,
  icon,
  color,
  topPx,
  heightPx,
  isActive,
  isSelected,
  isOpen,
  isModified,
  onClick,
  onDoubleClick,
  onContextMenu,
}: ScriptListRowProps) {
  const background = isActive
    ? 'bg-primary/10 dark:bg-primary/20'
    : isSelected
      ? 'bg-inset-light dark:bg-inset-dark/50'
      : 'hover:bg-gray-50 dark:hover:bg-slate-800/50';

  return (
    <div
      className={`absolute left-0 right-0 flex items-center gap-3 px-4 cursor-pointer border-b border-gray-100 dark:border-slate-700/50 ${background}`}
      style={{ top: topPx, height: heightPx }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      <span
        className={`material-icons-round text-lg ${isActive ? 'text-primary' : `${color} opacity-70`}`}
      >
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <div
          className={`text-sm truncate ${isActive ? 'text-primary font-medium' : 'text-theme-text'}`}
        >
          {name}
        </div>
        {detail && (
          <div className="text-xs text-gray-400 dark:text-slate-500 truncate">{detail}</div>
        )}
      </div>
      {isModified && <span className="w-2 h-2 rounded-full bg-warning" title="Unsaved changes" />}
      {isOpen && !isModified && (
        <span className="material-icons-round text-xs text-success">check_circle</span>
      )}
    </div>
  );
}
