import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { RC_CHAT, type ChatMessage } from './channel-messages';
import { ChatMessageRow, type ChatLinkHandlers } from './ChatMessageRow';
import { ChatSearchBar } from './ChatSearchBar';
import { useStickToBottom } from './use-stick-to-bottom';

interface ChatPanelProps extends ChatLinkHandlers {
  readonly channel: string;
  readonly messages: readonly ChatMessage[];
  readonly fontSize: number;
  readonly showTimestamps: boolean;
}

/** Rows rendered beyond each edge of the viewport. */
const OVERSCAN_ROWS = 20;
const MIN_ROW_PX = 20;

/** Matches source and text. An empty term keeps everything. */
function filterMessages(messages: readonly ChatMessage[], term: string): readonly ChatMessage[] {
  if (!term) return messages;
  const needle = term.toLowerCase();
  return messages.filter(
    ({ source, message }) =>
      source.toLowerCase().includes(needle) || message.toLowerCase().includes(needle),
  );
}

/** One channel's messages. Mount with the channel as `key`: scroll and filter are per channel. */
export const ChatPanel = memo(function ChatPanel({
  channel,
  messages,
  fontSize,
  showTimestamps,
  onPmClick,
  onFileClick,
}: ChatPanelProps) {
  const [isSearching, setIsSearching] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchTerm = searchInput.trim();
  const shown = useMemo(() => filterMessages(messages, searchTerm), [messages, searchTerm]);

  // A filtered list is being read, not followed.
  const { containerRef, handleScroll, scrollToBottom } = useStickToBottom(
    messages.at(-1)?.id,
    searchTerm !== '',
  );

  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => containerRef.current,
    estimateSize: useCallback(() => Math.max(MIN_ROW_PX, fontSize * 1.5 + 4), [fontSize]),
    overscan: OVERSCAN_ROWS,
  });
  const rows = virtualizer.getVirtualItems();
  const lastRow = rows.at(-1);

  useEffect(() => {
    const openSearch = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'f') return;
      e.preventDefault();
      setIsSearching(true);
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    document.addEventListener('keydown', openSearch);
    return () => document.removeEventListener('keydown', openSearch);
  }, []);

  const closeSearch = () => {
    setSearchInput('');
    setIsSearching(false);
    requestAnimationFrame(scrollToBottom);
  };

  return (
    <div data-panel="chat" className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {isSearching ? (
        <ChatSearchBar
          inputRef={searchInputRef}
          term={searchInput}
          onChange={setSearchInput}
          onClose={closeSearch}
          matchCount={searchTerm ? `${shown.length} / ${messages.length}` : null}
        />
      ) : (
        <div className="absolute right-2 top-0 z-10 flex items-center pointer-events-none">
          <button
            onClick={() => setIsSearching(true)}
            className="pointer-events-auto opacity-0 hover:opacity-100 focus:opacity-100 p-0.5 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition-opacity"
            title="Search messages (Ctrl+F)"
            tabIndex={-1}
          >
            <span className="material-icons-round text-[14px]">search</span>
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto font-mono custom-scrollbar"
        style={{ overflowAnchor: 'none', scrollbarGutter: 'stable' }}
        onScroll={handleScroll}
      >
        {shown.length === 0 && (
          <div className="text-center text-gray-500 italic mt-10">
            {emptyText(channel, searchTerm)}
          </div>
        )}
        {rows.length > 0 && <div style={{ height: rows[0].start }} />}
        {rows.map((row) => (
          <div key={shown[row.index].id} data-index={row.index} ref={virtualizer.measureElement}>
            <ChatMessageRow
              message={shown[row.index]}
              fontSize={fontSize}
              showTimestamps={showTimestamps}
              searchTerm={searchTerm}
              onPmClick={onPmClick}
              onFileClick={onFileClick}
            />
          </div>
        ))}
        {lastRow && <div style={{ height: virtualizer.getTotalSize() - lastRow.end }} />}
      </div>
    </div>
  );
});

function emptyText(channel: string, searchTerm: string): string {
  if (searchTerm) return `No messages match "${searchTerm}"`;
  return channel === RC_CHAT ? 'No messages yet' : `No messages in ${channel}`;
}
