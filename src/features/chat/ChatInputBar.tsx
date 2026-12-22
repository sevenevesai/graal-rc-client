import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import type { ChatInputState } from './use-chat-input';

interface ChatInputBarProps {
  readonly inputRef: RefObject<HTMLInputElement>;
  readonly input: ChatInputState;
  readonly placeholder: string;
  readonly onSend: () => void;
  /** Omitted for the RC channel, which is always writable. */
  readonly onMarkReadOnly?: () => void;
  readonly children?: ReactNode;
}

export function ChatInputBar({
  inputRef,
  input,
  placeholder,
  onSend,
  onMarkReadOnly,
  children,
}: ChatInputBarProps) {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') onSend();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      input.recall(e.key === 'ArrowUp' ? 1 : -1);
    }
  };

  return (
    <div className="p-4 bg-background-light dark:bg-background-dark border-t border-theme-border">
      <div className="flex items-center gap-3">
        <span className="text-gray-400 dark:text-slate-500 font-mono text-lg">&gt;</span>
        <input
          ref={inputRef}
          className="flex-1 bg-surface-light dark:bg-surface-dark border border-input-light dark:border-input-dark rounded-lg py-2.5 px-4 text-theme-text font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
          placeholder={placeholder}
          type="text"
          value={input.text}
          onChange={(e) => input.type(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          className="w-10 h-10 flex items-center justify-center bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors shadow-sm shrink-0"
          onClick={onSend}
          title="Send"
        >
          <span className="material-icons-round text-xl">send</span>
        </button>
        {onMarkReadOnly && (
          <button
            className="w-10 h-10 flex items-center justify-center text-gray-400 dark:text-slate-500 hover:text-theme-text rounded-lg hover:bg-surface-light dark:hover:bg-slate-700 transition-colors shrink-0"
            title="Mark this channel read-only (hide the input)"
            onClick={onMarkReadOnly}
          >
            <span className="material-icons-round text-xl">lock</span>
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

interface ReadOnlyBarProps {
  readonly onClear: () => void;
  readonly onUnlock: () => void;
}

/** Takes the input's place in a channel the user marked read-only. */
export function ReadOnlyBar({ onClear, onUnlock }: ReadOnlyBarProps) {
  const buttonClass =
    'flex items-center gap-1 text-xs text-gray-400 dark:text-slate-500 hover:text-theme-text transition-colors';
  return (
    <div className="px-4 py-2 bg-surface-light dark:bg-surface-dark border-t border-theme-border flex items-center justify-between gap-3">
      <span className="text-xs text-gray-400 dark:text-slate-500 italic">
        Log channel (read-only)
      </span>
      <div className="flex items-center gap-3 shrink-0">
        <button className={buttonClass} title="Clear this channel's messages" onClick={onClear}>
          <span className="material-icons-round text-sm">delete_sweep</span>
          Clear
        </button>
        <button
          className={buttonClass}
          title="Enable chat input for this channel"
          onClick={onUnlock}
        >
          <span className="material-icons-round text-sm">lock_open</span>
          Unlock
        </button>
      </div>
    </div>
  );
}
