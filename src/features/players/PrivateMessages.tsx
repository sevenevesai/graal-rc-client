import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { errorMessage } from '../../lib/use-remote-data';

export interface PMMessage {
  from: 'me' | 'them';
  message: string;
  timestamp: Date;
}

interface PrivateMessagesProps {
  messages: readonly PMMessage[];
  myName: string;
  theirName: string;
  inputRef: RefObject<HTMLTextAreaElement>;
  /** Unsent text, kept by the owner so that it survives a look at another tab. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Rejects when the message was not sent; its text then stays in the input. */
  onSend: (message: string) => Promise<void>;
  onDelete?: (index: number) => void;
  onClear?: () => void;
}

const MAX_INPUT_HEIGHT_PX = 80;

export function PrivateMessages({
  messages,
  myName,
  theirName,
  inputRef,
  draft,
  onDraftChange,
  onSend,
  onDelete,
  onClear,
}: PrivateMessagesProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="bg-surface-light dark:bg-surface-dark rounded-xl overflow-hidden flex flex-col flex-1 min-h-[200px]">
      <div className="px-4 py-3 border-b border-theme-border flex items-center justify-between bg-surface-light dark:bg-surface-dark">
        <h3 className="text-sm font-semibold text-theme-text flex items-center gap-2">
          <span className="material-icons-round text-primary">chat</span>
          Private Messages
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 dark:text-slate-500">
            {messages.length} message{messages.length !== 1 ? 's' : ''}
          </span>
          {messages.length > 0 && onClear && (
            <button
              onClick={onClear}
              className="p-1 text-gray-400 dark:text-slate-500 hover:text-danger dark:hover:text-danger transition-colors rounded"
              title="Clear all messages"
            >
              <span className="material-icons-round text-sm">delete</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-background-light dark:bg-background-dark/50 min-h-[80px]">
        {messages.length === 0 && (
          <div className="flex items-center justify-center gap-2 h-full text-gray-400 dark:text-slate-500 text-sm">
            <span className="material-icons-round text-lg opacity-50">chat_bubble_outline</span>
            No messages yet
          </div>
        )}
        {messages.map((message, index) => (
          <Message
            key={index}
            message={message}
            sender={message.from === 'me' ? myName : theirName}
            onDelete={onDelete && (() => onDelete(index))}
          />
        ))}
        <div ref={endRef} />
      </div>

      <Composer
        inputRef={inputRef}
        placeholder={`Message ${theirName}...`}
        draft={draft}
        onDraftChange={onDraftChange}
        onSend={onSend}
      />
    </div>
  );
}

interface MessageProps {
  message: PMMessage;
  sender: string;
  onDelete?: () => void;
}

function Message({ message: { from, message, timestamp }, sender, onDelete }: MessageProps) {
  const isMine = from === 'me';
  return (
    <div className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
      <span
        className={`text-[10px] font-medium mb-0.5 px-1 ${isMine ? 'text-primary' : 'text-theme-muted'}`}
      >
        {sender}
      </span>
      <div className={`flex items-start gap-1 max-w-[85%] ${isMine ? 'flex-row-reverse' : ''}`}>
        <div
          className={`px-3 py-2 rounded-2xl ${
            isMine
              ? 'bg-primary text-white rounded-br-md'
              : 'bg-white dark:bg-slate-700 text-theme-text rounded-bl-md shadow-sm'
          }`}
        >
          <p className="text-sm whitespace-pre-wrap break-words">{message}</p>
          <p
            className={`text-[10px] mt-1 ${isMine ? 'text-white/70' : 'text-gray-400 dark:text-slate-500'}`}
          >
            {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        {onDelete && (
          <button
            onClick={onDelete}
            className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-300 dark:text-slate-600 hover:text-danger dark:hover:text-danger transition-all shrink-0 mt-1"
            title="Delete message"
          >
            <span className="material-icons-round text-sm">delete</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface ComposerProps {
  inputRef: RefObject<HTMLTextAreaElement>;
  placeholder: string;
  draft: string;
  onDraftChange: (draft: string) => void;
  onSend: (message: string) => Promise<void>;
}

function Composer({ inputRef, placeholder, draft, onDraftChange, onSend }: ComposerProps) {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fit the input to its text. It has to shrink first, or `scrollHeight` never goes down.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, MAX_INPUT_HEIGHT_PX)}px`;
  }, [draft, inputRef]);

  const send = async () => {
    const message = draft.trim();
    if (!message || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await onSend(message);
      onDraftChange('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="p-3 border-t border-theme-border bg-surface-light dark:bg-surface-dark">
      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          placeholder={placeholder}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          rows={1}
          className="flex-1 min-h-[38px] px-3 py-2 bg-inset-light dark:bg-inset-dark border-0 rounded-full text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary resize-none overflow-hidden"
        />
        <button
          onClick={() => void send()}
          disabled={!draft.trim() || isSending}
          className="w-10 h-10 flex items-center justify-center bg-primary text-white rounded-full hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <span className={`material-icons-round text-lg ${isSending ? 'animate-spin' : ''}`}>
            {isSending ? 'refresh' : 'send'}
          </span>
        </button>
      </div>
      <p
        className={`text-[10px] mt-1.5 text-center ${error ? 'text-danger' : 'text-gray-400 dark:text-slate-500'}`}
      >
        {error ? `Not sent: ${error}` : 'Enter to send, Shift+Enter for new line'}
      </p>
    </div>
  );
}
