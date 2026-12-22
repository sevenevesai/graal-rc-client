import type { RefObject } from 'react';

interface ChatSearchBarProps {
  readonly inputRef: RefObject<HTMLInputElement>;
  readonly term: string;
  readonly onChange: (term: string) => void;
  readonly onClose: () => void;
  /** Shown while a filter is active, e.g. "3 / 120". */
  readonly matchCount: string | null;
}

export function ChatSearchBar({
  inputRef,
  term,
  onChange,
  onClose,
  matchCount,
}: ChatSearchBarProps) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 border-b border-theme-border bg-background-light dark:bg-background-dark shrink-0">
      <span className="material-icons-round text-gray-400 dark:text-slate-500 text-[14px] shrink-0">
        search
      </span>
      <input
        ref={inputRef}
        type="text"
        value={term}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        placeholder="Filter messages…"
        className="flex-1 bg-transparent text-xs text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-slate-500 outline-none min-w-0"
        autoFocus
        autoComplete="off"
        spellCheck={false}
      />
      {matchCount && (
        <span className="text-xs text-gray-400 dark:text-slate-500 shrink-0 whitespace-nowrap">
          {matchCount}
        </span>
      )}
      <button
        onClick={onClose}
        className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 shrink-0"
        title="Clear search (Escape)"
      >
        <span className="material-icons-round text-[14px]">close</span>
      </button>
    </div>
  );
}
