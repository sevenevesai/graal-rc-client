import type { FileFilter } from './use-file-filter';

const GAP_ABOVE_STATUS_BAR_PX = 36;

interface FilterBoxProps {
  filter: FileFilter;
  shownCount: number;
  totalCount: number;
  /** Height of whatever is docked between the list and the status bar. */
  bottomInset: number;
}

export function FilterBox({ filter, shownCount, totalCount, bottomInset }: FilterBoxProps) {
  if (!filter.visible) return null;

  return (
    <div
      className="absolute right-3 z-20 flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface-light dark:bg-surface-dark shadow-lg border border-input-light dark:border-input-dark"
      style={{ bottom: bottomInset + GAP_ABOVE_STATUS_BAR_PX }}
    >
      <span className="material-icons-round text-sm text-gray-400 dark:text-slate-500">search</span>
      <input
        ref={filter.inputRef}
        type="text"
        value={filter.query}
        autoFocus
        onChange={(event) => filter.setQuery(event.target.value)}
        onBlur={filter.hideIfEmpty}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          if (filter.query) filter.setQuery('');
          else filter.close();
        }}
        placeholder="Filter…"
        spellCheck={false}
        className="w-44 text-xs bg-transparent border-0 focus:outline-none text-gray-700 dark:text-slate-200 placeholder-gray-400 dark:placeholder-slate-500"
      />
      {filter.query && (
        <span className="text-[10px] font-mono text-theme-muted whitespace-nowrap">
          {shownCount}/{totalCount}
        </span>
      )}
      <button
        onClick={filter.close}
        className="p-0.5 rounded hover:bg-hover-light dark:hover:bg-hover-dark text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 transition-colors"
        title="Close (Esc)"
      >
        <span className="material-icons-round text-sm">close</span>
      </button>
    </div>
  );
}
