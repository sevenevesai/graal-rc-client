import type { TreeRow } from '../../lib/folder-tree';
import { PANE_STYLES } from './pane-styles';
import type { BrowserContext } from './types';
import type { FileDrag } from './use-file-drag';

const BASE_INDENT_PX = 8;
const INDENT_PER_LEVEL_PX = 16;

interface FolderTreeProps {
  pane: BrowserContext;
  rows: TreeRow[];
  expanded: ReadonlySet<string>;
  /** Null when the file list shows the other pane. */
  selectedPath: string | null;
  drag: FileDrag;
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
  onExpand: (path: string) => void;
}

export function FolderTree(props: FolderTreeProps) {
  const { pane, rows, expanded, selectedPath, drag, onSelect, onToggle, onExpand } = props;
  const styles = PANE_STYLES[pane];

  const rowStyle = (path: string) => {
    if (path === selectedPath) return styles.selectedRow;
    if (drag.isDropTarget(pane, path)) {
      return 'bg-purple-100 dark:bg-purple-900/30 ring-1 ring-purple-400/50';
    }
    return 'hover:bg-hover-light dark:hover:bg-hover-dark/50';
  };

  return (
    <div className="flex-1 overflow-y-auto py-1">
      {rows.map(({ path, name, depth, hasChildren }) => {
        const isSelected = path === selectedPath;
        return (
          <div
            key={path}
            className={`flex items-center gap-1 px-2 py-1.5 mx-1 rounded-md cursor-pointer transition-all ${rowStyle(path)}`}
            style={{ paddingLeft: BASE_INDENT_PX + depth * INDENT_PER_LEVEL_PX }}
            onClick={() => onSelect(path)}
            {...drag.folderHandlers(pane, path, onExpand)}
          >
            {hasChildren ? (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onToggle(path);
                }}
                className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"
              >
                <span className="material-icons-round text-lg">
                  {expanded.has(path) ? 'expand_more' : 'chevron_right'}
                </span>
              </button>
            ) : (
              <div className="w-5" />
            )}
            <span className={`material-icons-round text-lg ${styles.folderIcon}`}>
              {isSelected ? 'folder_open' : 'folder'}
            </span>
            <span
              className={`flex-1 text-sm truncate ${isSelected ? styles.selectedText : 'text-theme-text'}`}
            >
              {name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
