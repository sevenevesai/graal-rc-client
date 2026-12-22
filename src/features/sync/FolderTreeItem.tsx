import React, { useState } from 'react';

const INDENT_PX = 12;
const CHECKBOX_CLASS = 'w-3.5 h-3.5 rounded border-input-light dark:border-input-dark';

export interface FolderTree {
  readonly selected: readonly string[];
  readonly excluded: readonly string[];
  /** Loaded subfolders by parent. */
  readonly subfolders: ReadonlyMap<string, string[]>;
  loadSubfolders: (folder: string) => Promise<void>;
  /** Pick or drop a top-level folder. */
  toggleSelected: (folder: string) => void;
  /** Leave out a subfolder of a picked folder, or take it back in. */
  toggleExcluded: (folder: string) => void;
}

interface FolderTreeItemProps {
  tree: FolderTree;
  folder: string;
  /** 0 for a top-level folder. */
  depth?: number;
}

export const FolderTreeItem: React.FC<FolderTreeItemProps> = ({ tree, folder, depth = 0 }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isRoot = depth === 0;
  const isExcluded = tree.excluded.includes(folder);
  const isIncluded = isRoot ? tree.selected.includes(folder) : !isExcluded;
  const subfolders = tree.subfolders.get(folder);
  // Top-level folders load their subfolders when opened, so they always offer to.
  const canOpen = isIncluded && (isRoot || (subfolders !== undefined && subfolders.length > 0));

  const toggleOpen = async () => {
    if (!isOpen && !subfolders) {
      setIsLoading(true);
      await tree.loadSubfolders(folder);
      setIsLoading(false);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div>
      <div
        className={`flex items-center gap-1 py-0.5 px-1 hover:bg-slate-50 dark:hover:bg-slate-800 ${
          isExcluded ? 'bg-danger/10 opacity-60' : ''
        }`}
        style={{ paddingLeft: `${depth * INDENT_PX + 4}px` }}
      >
        {canOpen ? (
          <button
            onClick={() => void toggleOpen()}
            className="p-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            disabled={isLoading}
          >
            <span className={`material-icons-round text-base ${isLoading ? 'animate-spin' : ''}`}>
              {isLoading ? 'sync' : isOpen ? 'expand_more' : 'chevron_right'}
            </span>
          </button>
        ) : (
          <span className="w-4" />
        )}
        <input
          type="checkbox"
          checked={isIncluded}
          onChange={() => (isRoot ? tree.toggleSelected(folder) : tree.toggleExcluded(folder))}
          className={CHECKBOX_CLASS}
        />
        <span
          className={`text-xs flex-1 ${isExcluded ? 'line-through text-slate-400' : 'text-theme-text'}`}
        >
          {folder.split('/').pop()}
        </span>
        {isExcluded && <span className="text-xs text-danger">excl</span>}
      </div>

      {isOpen &&
        isIncluded &&
        subfolders?.map((subfolder) => (
          <FolderTreeItem key={subfolder} tree={tree} folder={subfolder} depth={depth + 1} />
        ))}
    </div>
  );
};
