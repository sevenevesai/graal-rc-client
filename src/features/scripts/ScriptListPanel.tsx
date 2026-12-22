import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { SmartContextMenu, type ContextMenuItem } from '../../components/SmartContextMenu';
import { ScriptListHeader, type ScriptListLabels } from './ScriptListHeader';
import { ScriptListRow } from './ScriptListRow';
import { filterByText, type NamedItem } from './script-list';
import type { ScriptList } from './use-script-list';

const OVERSCAN_ROWS = 5;

export interface ScriptListState {
  searchQuery: string;
  scrollTop: number;
}

export interface ListNotice {
  text: string;
  isError: boolean;
}

interface ScriptListPanelProps<T extends NamedItem> {
  /** Value of the `data-panel` attribute, which custom CSS selects on. */
  panelId: string;
  labels: ScriptListLabels;
  icon: string;
  color: string;
  rowHeightPx: number;
  list: ScriptList<T>;
  /** The part of `list` to show, for panels that filter by more than the search text. */
  items: readonly T[];
  /** Must be stable: a new function filters the whole list again. */
  searchTextsOf: (item: T) => readonly string[];
  iconOf?: (item: T) => string;
  detailOf?: (item: T) => string;
  menuItemsOf: (item: T) => ContextMenuItem[];
  openScripts: ReadonlyArray<{ name: string; isModified: boolean }>;
  activeName?: string;
  filterControls?: ReactNode;
  notice: ListNotice | null;
  onDismissNotice: () => void;
  onCreate: () => void;
  onOpen: (item: T) => void;
  /** An already open script was clicked. */
  onSelect?: (name: string) => void;
  /** Search and scroll position from the last time the panel was shown. */
  cachedState?: ScriptListState;
  onStateChange?: (state: ScriptListState) => void;
}

/** Searchable, virtualised list of scripts with a create button and a context menu per row. */
export function ScriptListPanel<T extends NamedItem>(props: ScriptListPanelProps<T>) {
  const { list, items, labels, icon, color, rowHeightPx, searchTextsOf, cachedState } = props;
  const { onOpen, onSelect, onStateChange } = props;

  const [searchQuery, setSearchQuery] = useState(cachedState?.searchQuery ?? '');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [menu, setMenu] = useState<{ x: number; y: number; item: T } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const restoredScrollTopRef = useRef(cachedState?.scrollTop ?? 0);

  const visibleItems = useMemo(
    () => filterByText(items, searchQuery, searchTextsOf),
    [items, searchQuery, searchTextsOf],
  );

  const virtualizer = useVirtualizer({
    count: visibleItems.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeightPx,
    overscan: OVERSCAN_ROWS,
  });

  useEffect(() => setSelectedIndex(-1), [visibleItems]);

  // The rows have to exist before the container can scroll to the restored position.
  useEffect(() => {
    if (list.isLoading || !scrollRef.current || restoredScrollTopRef.current === 0) return;
    scrollRef.current.scrollTop = restoredScrollTopRef.current;
    restoredScrollTopRef.current = 0;
  }, [list.isLoading]);

  const changeSearch = (query: string) => {
    setSearchQuery(query);
    onStateChange?.({ searchQuery: query, scrollTop: scrollRef.current?.scrollTop ?? 0 });
  };

  const handleSearchKeyDown = (e: KeyboardEvent) => {
    if (visibleItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, visibleItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      onOpen(visibleItems[selectedIndex]);
    }
  };

  /** Typing anywhere in the panel searches: the focused input receives the key itself. */
  const handlePanelKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key.length === 1) searchInputRef.current?.focus();
  };

  const renderRow = (index: number, topPx: number) => {
    const item = visibleItems[index];
    const openScript = props.openScripts.find((script) => script.name === item.name);
    return (
      <ScriptListRow
        // Servers return duplicate names, so the name alone is not unique.
        key={`${item.name}-${index}`}
        name={item.name}
        detail={props.detailOf?.(item)}
        icon={props.iconOf?.(item) ?? icon}
        color={color}
        topPx={topPx}
        heightPx={rowHeightPx}
        isActive={props.activeName === item.name}
        isSelected={selectedIndex === index}
        isOpen={openScript !== undefined}
        isModified={openScript?.isModified ?? false}
        onClick={() => {
          setSelectedIndex(index);
          if (openScript) onSelect?.(item.name);
        }}
        onDoubleClick={() => onOpen(item)}
        onContextMenu={(e: MouseEvent) => {
          e.preventDefault();
          setMenu({ x: e.clientX, y: e.clientY, item });
        }}
      />
    );
  };

  return (
    <div
      data-panel={props.panelId}
      className="flex flex-col h-full"
      onKeyDown={handlePanelKeyDown}
      tabIndex={-1}
    >
      <ScriptListHeader
        labels={labels}
        icon={icon}
        color={color}
        isLoading={list.isLoading}
        visibleCount={visibleItems.length}
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        onSearchChange={changeSearch}
        onSearchKeyDown={handleSearchKeyDown}
        filterControls={props.filterControls}
        onCreate={props.onCreate}
        onRefresh={() => void list.refresh()}
      />

      {props.notice && <NoticeBar notice={props.notice} onDismiss={props.onDismissNotice} />}

      <div
        className="flex-1 overflow-y-auto custom-scrollbar"
        ref={scrollRef}
        onScroll={(e) => onStateChange?.({ searchQuery, scrollTop: e.currentTarget.scrollTop })}
      >
        {list.isLoading ? (
          <LoadingState />
        ) : list.error ? (
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        ) : visibleItems.length === 0 ? (
          <EmptyState icon={icon} plural={labels.plural} isSearching={searchQuery !== ''} />
        ) : (
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((row) => renderRow(row.index, row.start))}
          </div>
        )}
      </div>

      {menu && (
        <SmartContextMenu
          x={menu.x}
          y={menu.y}
          items={props.menuItemsOf(menu.item)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

function NoticeBar({ notice, onDismiss }: { notice: ListNotice; onDismiss: () => void }) {
  return (
    <div
      className={`flex items-center gap-2 px-4 py-2 text-sm border-b border-theme-border ${
        notice.isError ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
      }`}
    >
      <span className="material-icons-round text-lg">
        {notice.isError ? 'error_outline' : 'check_circle'}
      </span>
      <span className="flex-1">{notice.text}</span>
      <button onClick={onDismiss} title="Dismiss">
        <span className="material-icons-round text-sm">close</span>
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center h-32">
      <span className="material-icons-round text-4xl text-gray-300 dark:text-slate-600 animate-spin">
        sync
      </span>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-4 text-center">
      <span className="material-icons-round text-4xl text-danger mb-2 block">error_outline</span>
      <p className="text-danger text-sm">{message}</p>
      <button
        onClick={onRetry}
        className="mt-3 px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-dark"
      >
        Retry
      </button>
    </div>
  );
}

interface EmptyStateProps {
  icon: string;
  plural: string;
  isSearching: boolean;
}

function EmptyState({ icon, plural, isSearching }: EmptyStateProps) {
  return (
    <div className="p-8 text-center">
      <span className="material-icons-round text-5xl text-gray-300 dark:text-slate-600 mb-3 block">
        {isSearching ? 'search_off' : icon}
      </span>
      <p className="text-gray-500 dark:text-slate-500">
        {isSearching ? `No ${plural} match your search` : `No ${plural} found`}
      </p>
    </div>
  );
}
