import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { fileIcon, fileIconColor } from './file-types';
import { formatFileSize, formatModTime } from '../../lib/format';
import { PANE_STYLES } from './pane-styles';
import { ROW_HEIGHT_PX } from './row-window';
import type { BrowserContext, FileEntry } from './types';

interface RenameInputProps {
  name: string;
  className: string;
  onSubmit: (newName: string) => void;
  onCancel: () => void;
}

function RenameInput({ name, className, onSubmit, onCancel }: RenameInputProps) {
  const [value, setValue] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onSubmit(value);
        if (event.key === 'Escape') onCancel();
      }}
      onBlur={() => onSubmit(value)}
      onClick={(event) => event.stopPropagation()}
      className={`flex-1 px-2 py-0.5 text-sm bg-surface-light dark:bg-surface-dark border rounded focus:outline-none ${className}`}
    />
  );
}

export interface FileRowProps {
  pane: BrowserContext;
  entry: FileEntry;
  /** Position in the full list. */
  index: number;
  isSelected: boolean;
  isHighlighted: boolean;
  isBusy: boolean;
  isRenaming: boolean;
  /** Cells between the name and the size. */
  details?: ReactNode;
  onRename: (newName: string) => void;
  onCancelRename: () => void;
  onClick: (event: MouseEvent) => void;
  onDoubleClick: () => void;
  onContextMenu: (event: MouseEvent) => void;
  onDragStart: (event: DragEvent) => void;
  onDragEnd: () => void;
}

function RowIcon({ entry, isBusy }: { entry: FileEntry; isBusy: boolean }) {
  if (isBusy) {
    return <span className="material-icons-round text-xl text-primary animate-spin">sync</span>;
  }
  const color = entry.isDirectory ? 'text-info' : fileIconColor(entry.name);
  return (
    <span className={`material-icons-round text-xl ${color}`}>
      {entry.isDirectory ? 'folder' : fileIcon(entry.name)}
    </span>
  );
}

export function FileRow(props: FileRowProps) {
  const { pane, entry, index, isSelected, isHighlighted, isBusy, isRenaming, details } = props;
  const styles = PANE_STYLES[pane];

  let rowStyle = 'hover:bg-gray-50 dark:hover:bg-slate-800/50';
  if (isSelected) rowStyle = styles.selectedRow;
  if (isHighlighted) {
    rowStyle =
      'bg-warning/30 ring-2 ring-warning shadow-[0_0_12px_rgba(251,191,36,0.3)] animate-pulse';
  }

  return (
    <div
      className={`absolute inset-x-0 flex items-center px-4 mx-2 rounded-md cursor-pointer transition-all duration-300 ${rowStyle}`}
      style={{ top: index * ROW_HEIGHT_PX, height: ROW_HEIGHT_PX }}
      draggable={!entry.isDirectory}
      onClick={props.onClick}
      onDoubleClick={props.onDoubleClick}
      onContextMenu={props.onContextMenu}
      onDragStart={props.onDragStart}
      onDragEnd={props.onDragEnd}
    >
      <div className="flex-1 flex items-center gap-3 min-w-0">
        <RowIcon entry={entry} isBusy={isBusy} />
        {isRenaming ? (
          <RenameInput
            name={entry.name}
            className={styles.input}
            onSubmit={props.onRename}
            onCancel={props.onCancelRename}
          />
        ) : (
          <span className="text-sm text-theme-text truncate">{entry.name}</span>
        )}
      </div>
      {details}
      <div className="w-24 text-right text-xs text-theme-muted">
        {entry.isDirectory ? '-' : formatFileSize(entry.size)}
      </div>
      <div className="w-40 text-right text-xs text-theme-muted">{formatModTime(entry.modTime)}</div>
    </div>
  );
}
