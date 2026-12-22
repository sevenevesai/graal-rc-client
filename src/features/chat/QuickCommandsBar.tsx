import { useMemo } from 'react';
import { useOverflowScroll } from '../../lib/use-overflow-scroll';
import type { CustomCommand } from './command-storage';
import { resolveFavorites } from './favorites';

interface QuickCommandsBarProps {
  readonly favorites: readonly string[];
  readonly customCommands: readonly CustomCommand[];
  readonly onCommandClick: (command: string) => void;
  readonly onOpenCommandsDialog: () => void;
}

const SCROLL_STEP_PX = 150;

export function QuickCommandsBar({
  favorites,
  customCommands,
  onCommandClick,
  onOpenCommandsDialog,
}: QuickCommandsBarProps) {
  const commands = useMemo(
    () => resolveFavorites(favorites, customCommands),
    [favorites, customCommands],
  );
  const { ref, canScrollLeft, canScrollRight, scrollBy } = useOverflowScroll(
    commands,
    SCROLL_STEP_PX,
  );

  return (
    <div className="flex items-center gap-1">
      {canScrollLeft && <ScrollButton direction="left" onClick={() => scrollBy('left')} />}

      <div
        ref={ref}
        className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0"
      >
        {favorites.length === 0 && (
          <span className="text-xs text-gray-400 dark:text-slate-500 italic px-2">
            No quick commands — click + to add
          </span>
        )}
        {commands.map(({ key, label, command, description, source }) => (
          <button
            key={key}
            className={`shrink-0 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
              source === 'custom'
                ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:border-emerald-400 dark:hover:border-emerald-600'
                : 'border-input-light dark:border-input-dark text-theme-muted hover:bg-hover-light dark:hover:bg-hover-dark hover:border-gray-400 dark:hover:border-slate-500 hover:text-theme-text'
            }`}
            onClick={() => onCommandClick(command)}
            title={description ? `${label} — ${description}` : label}
          >
            {label}
          </button>
        ))}
      </div>

      {canScrollRight && <ScrollButton direction="right" onClick={() => scrollBy('right')} />}

      <button
        onClick={onOpenCommandsDialog}
        className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md border border-dashed border-input-light dark:border-input-dark text-gray-400 dark:text-slate-500 hover:bg-hover-light dark:hover:bg-hover-dark hover:border-gray-400 dark:hover:border-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition-colors"
        title="Manage quick commands"
      >
        <span className="material-icons-round text-base">add</span>
      </button>
    </div>
  );
}

function ScrollButton({
  direction,
  onClick,
}: {
  direction: 'left' | 'right';
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 w-6 h-7 flex items-center justify-center text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition-colors"
      title={`Scroll ${direction}`}
    >
      <span className="material-icons-round text-base">chevron_{direction}</span>
    </button>
  );
}
