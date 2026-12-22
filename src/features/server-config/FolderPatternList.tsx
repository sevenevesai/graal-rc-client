import { ROOT_FOLDER, RULE_TYPES, type FilePattern, type RuleType } from './folder-config';
import { RULE_TYPE_STYLES } from './rule-type-styles';

interface FolderPatternListProps {
  folder: string;
  patterns: readonly FilePattern[];
  onToggleType: (pattern: FilePattern, type: RuleType) => void;
  onDelete: (pattern: FilePattern) => void;
  autoAddFile: boolean;
  onAutoAddFileChange: (autoAddFile: boolean) => void;
}

export function FolderPatternList({
  folder,
  patterns,
  onToggleType,
  onDelete,
  autoAddFile,
  onAutoAddFileChange,
}: FolderPatternListProps) {
  return (
    <>
      <div className="px-4 py-3 border-b border-theme-border bg-surface-light dark:bg-surface-dark/50">
        <div className="flex items-center gap-2">
          <span className="material-icons-round text-gray-400 dark:text-slate-500">
            folder_open
          </span>
          <span className="font-medium text-theme-text">
            {folder === ROOT_FOLDER ? 'levels/' : `${folder}/`}
          </span>
        </div>
        <p className="text-xs text-gray-500 dark:text-slate-500 mt-1">
          {patterns.length} pattern{patterns.length !== 1 ? 's' : ''} configured
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {patterns.length === 0 ? (
          <div className="text-center text-gray-400 dark:text-slate-500 py-8">
            <span className="material-icons-round text-4xl mb-2 block">folder_off</span>
            <p>No patterns for this folder</p>
            <p className="text-xs mt-1">Patterns are on child folders</p>
          </div>
        ) : (
          <div className="space-y-2">
            {patterns.map((pattern) => (
              <PatternRow
                key={pattern.pattern}
                pattern={pattern}
                onToggleType={(type) => onToggleType(pattern, type)}
                onDelete={() => onDelete(pattern)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-theme-border bg-surface-light dark:bg-surface-dark/50">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={autoAddFile}
            onChange={(e) => onAutoAddFileChange(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
          />
          <span className="text-sm text-theme-muted">
            Auto-add <span className={`font-medium ${RULE_TYPE_STYLES.file.text}`}>file</span> when
            adding <span className={`font-medium ${RULE_TYPE_STYLES.level.text}`}>level</span> for
            .nw/.gmap
          </span>
        </label>
      </div>
    </>
  );
}

interface PatternRowProps {
  pattern: FilePattern;
  onToggleType: (type: RuleType) => void;
  onDelete: () => void;
}

function PatternRow({ pattern, onToggleType, onDelete }: PatternRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-theme-border bg-surface-light dark:bg-surface-dark/50">
      <span className="material-icons-round text-gray-400 dark:text-slate-500">description</span>
      <span className="flex-1 font-mono text-sm text-theme-text">{pattern.filename}</span>

      <div className="flex gap-2">
        {RULE_TYPES.map((type) => {
          const isEnabled = pattern.types.has(type);
          const { text, background } = RULE_TYPE_STYLES[type];
          return (
            <label
              key={type}
              className={`flex items-center gap-1 px-2 py-1 rounded cursor-pointer transition-colors ${
                isEnabled ? background : 'bg-inset-light dark:bg-inset-dark'
              }`}
              title={type}
            >
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={() => onToggleType(type)}
                className="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className={`text-xs font-medium ${text}`}>{type}</span>
            </label>
          );
        })}
      </div>

      <button
        onClick={onDelete}
        className="p-1 rounded hover:bg-danger/15 text-gray-400 hover:text-danger transition-colors"
        title="Delete pattern"
      >
        <span className="material-icons-round text-lg">delete</span>
      </button>
    </div>
  );
}
