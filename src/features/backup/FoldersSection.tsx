import { useMemo } from 'react';
import { indexFolders, treeRows } from '../../lib/folder-tree';
import { countLabel } from '../../lib/format';
import { toggled, toggleFolder, type BackupConfig } from './backup-config';
import { OptionCheckbox } from './OptionCheckbox';

const BASE_INDENT_PX = 8;
const INDENT_PER_LEVEL_PX = 16;
const NO_FOLDERS: [] = [];

interface FoldersSectionProps {
  config: BackupConfig;
  folders: readonly string[];
  expandedFolders: ReadonlySet<string>;
  showFilters: boolean;
  onChange: (changes: Partial<BackupConfig>) => void;
  onExpandedChange: (expandedFolders: ReadonlySet<string>) => void;
}

export function FoldersSection(props: FoldersSectionProps) {
  const { config, folders, expandedFolders, showFilters, onChange, onExpandedChange } = props;
  const index = useMemo(() => indexFolders(folders), [folders]);
  const rows = treeRows(
    index.get('') ?? NO_FOLDERS,
    (path) => index.get(path) ?? NO_FOLDERS,
    expandedFolders,
  );

  const selectAll = () => {
    const paths = [...index.values()].flat().map((folder) => folder.path);
    onChange({ selectedFolders: new Set(paths) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <OptionCheckbox
          label="Include subfolders when selecting"
          checked={config.includeSubfolders}
          onChange={(includeSubfolders) => onChange({ includeSubfolders })}
        />
        <div className="flex items-center gap-2">
          <button onClick={selectAll} className="text-xs text-primary hover:underline">
            Select All
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => onChange({ selectedFolders: new Set() })}
            className="text-xs text-slate-500 hover:underline"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="border border-theme-border rounded-lg overflow-hidden">
        <div className="max-h-80 overflow-auto">
          {rows.length === 0 && (
            <div className="py-12 text-center text-slate-400">
              <span className="material-icons-round text-3xl mb-2">folder_off</span>
              <p className="text-sm">No folders available</p>
            </div>
          )}
          {rows.map(({ path, name, depth, hasChildren }) => {
            const isSelected = config.selectedFolders.has(path);
            return (
              <div
                key={path}
                className={`flex items-center gap-1 py-1 px-2 rounded cursor-pointer hover:bg-hover-light dark:hover:bg-hover-dark ${
                  isSelected ? 'bg-primary/10 dark:bg-primary/20' : ''
                }`}
                style={{ paddingLeft: BASE_INDENT_PX + depth * INDENT_PER_LEVEL_PX }}
              >
                <button
                  onClick={() => onExpandedChange(toggled(expandedFolders, path))}
                  className={`w-4 h-4 flex items-center justify-center ${hasChildren ? '' : 'invisible'}`}
                >
                  <span className="material-icons-round text-sm text-slate-400">
                    {expandedFolders.has(path) ? 'expand_more' : 'chevron_right'}
                  </span>
                </button>
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onChange({ selectedFolders: toggleFolder(config, path) })}
                  className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span className="material-icons-round text-sm text-warning">folder</span>
                <span className="text-sm flex-1 truncate">{name}</span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-slate-500">
        {countLabel(config.selectedFolders.size, 'folder')} selected
      </p>

      {showFilters && (
        <div className="space-y-3 p-3 bg-surface-light dark:bg-surface-dark rounded-lg">
          <PatternInput
            label="File Types (comma-separated, e.g., *.nw,*.png)"
            placeholder="Leave empty for all files"
            value={config.fileTypeFilter}
            onChange={(fileTypeFilter) => onChange({ fileTypeFilter })}
          />
          <PatternInput
            label="Exclude Patterns (comma-separated, e.g., *.bak,temp/*)"
            placeholder="Leave empty to include all"
            value={config.excludePatterns}
            onChange={(excludePatterns) => onChange({ excludePatterns })}
          />
        </div>
      )}
    </div>
  );
}

function PatternInput(props: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-theme-muted mb-1">{props.label}</label>
      <input
        type="text"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder}
        className="w-full px-3 py-1.5 text-sm bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded focus:outline-none focus:ring-1 focus:ring-primary"
      />
    </div>
  );
}
