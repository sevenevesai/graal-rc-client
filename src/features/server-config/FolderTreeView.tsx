import { RULE_TYPES, type FolderNode } from './folder-config';
import { RULE_TYPE_STYLES } from './rule-type-styles';

interface FolderTreeViewProps {
  nodes: readonly FolderNode[];
  selectedPath: string | null;
  isExpanded: (path: string) => boolean;
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
  emptyText: string;
}

export function FolderTreeView({
  nodes,
  selectedPath,
  isExpanded,
  onSelect,
  onToggle,
  emptyText,
}: FolderTreeViewProps) {
  if (nodes.length === 0) {
    return (
      <div className="p-4 text-center text-gray-400 dark:text-slate-500 text-sm">{emptyText}</div>
    );
  }

  return (
    <div className="py-1">
      {nodes.map((node) => (
        <FolderRow
          key={node.path}
          node={node}
          isSelected={node.path === selectedPath}
          isExpanded={node.depth === 0 || isExpanded(node.path)}
          onSelect={() => onSelect(node.path)}
          onToggle={() => onToggle(node.path)}
        />
      ))}
    </div>
  );
}

interface FolderRowProps {
  node: FolderNode;
  isSelected: boolean;
  isExpanded: boolean;
  onSelect: () => void;
  onToggle: () => void;
}

function FolderRow({ node, isSelected, isExpanded, onSelect, onToggle }: FolderRowProps) {
  return (
    <div
      className={`flex items-center gap-1 px-2 py-1.5 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-primary/10 dark:bg-primary/20'
          : 'hover:bg-hover-light dark:hover:bg-hover-dark/50'
      }`}
      style={{ paddingLeft: `${8 + node.depth * 16}px` }}
      onClick={onSelect}
    >
      {node.hasChildren && node.depth > 0 ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"
        >
          <span className="material-icons-round text-lg">
            {isExpanded ? 'expand_more' : 'chevron_right'}
          </span>
        </button>
      ) : (
        <div className="w-5" />
      )}

      <span className="material-icons-round text-lg text-gray-400 dark:text-slate-500">
        {isExpanded ? 'folder_open' : 'folder'}
      </span>
      <span
        className={`flex-1 text-sm truncate ${isSelected ? 'text-primary font-medium' : 'text-theme-text'}`}
      >
        {node.name}
      </span>

      <div className="flex gap-0.5">
        {RULE_TYPES.filter((type) => node.types.has(type)).map((type) => {
          const { letter, text, background } = RULE_TYPE_STYLES[type];
          return (
            <span
              key={type}
              className={`w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center ${background} ${text}`}
              title={type}
            >
              {letter}
            </span>
          );
        })}
      </div>
    </div>
  );
}
