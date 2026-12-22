import { useState } from 'react';
import type { ArchiveFolder } from '../../../shared/backup';
import { countLabel, formatFileSize } from '../../lib/format';
import { toggled } from './backup-config';
import { SelectableList } from './RestoreDialogParts';

/** Archives can hold thousands of files per folder; rendering them all would stall the dialog. */
const MAX_LISTED_FILES = 50;

interface FolderChecklistProps {
  folders: readonly ArchiveFolder[];
  selected: ReadonlySet<string>;
  summary: string;
  onChange: (selected: ReadonlySet<string>) => void;
}

/** The folders of an archive, each of which expands to show its files. */
export function FolderChecklist({ folders, selected, summary, onChange }: FolderChecklistProps) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const isAllSelected = selected.size === folders.length;
  return (
    <SelectableList
      title={`Folders (${folders.length})`}
      summary={summary}
      isAllSelected={isAllSelected}
      onToggleAll={() =>
        onChange(isAllSelected ? new Set() : new Set(folders.map((folder) => folder.path)))
      }
    >
      <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-700">
        {folders.map((folder) => (
          <div key={folder.path}>
            <div className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-slate-700/50">
              <input
                type="checkbox"
                checked={selected.has(folder.path)}
                onChange={() => onChange(toggled(selected, folder.path))}
                className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <button
                onClick={() => setExpanded(toggled(expanded, folder.path))}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 flex items-center"
              >
                <span
                  className={`material-icons-round text-base transition-transform ${
                    expanded.has(folder.path) ? 'rotate-90' : ''
                  }`}
                >
                  chevron_right
                </span>
              </button>
              <span className="material-icons-round text-base text-warning">folder</span>
              <span className="flex-1 text-sm text-theme-text truncate font-mono">
                {folder.path}/
              </span>
              <span className="text-xs text-theme-muted">
                {countLabel(folder.files.length, 'file')}
              </span>
            </div>
            {expanded.has(folder.path) && <FileList files={folder.files} />}
          </div>
        ))}
      </div>
    </SelectableList>
  );
}

function FileList({ files }: { files: ArchiveFolder['files'] }) {
  return (
    <div className="max-h-40 overflow-y-auto bg-surface-light dark:bg-surface-dark border-t border-gray-100 dark:border-slate-700">
      {files.slice(0, MAX_LISTED_FILES).map((file) => (
        <div
          key={file.path}
          className="flex items-center gap-2 px-4 py-1 pl-16 text-xs text-theme-muted"
        >
          <span className="material-icons-round text-sm text-gray-400">description</span>
          <span className="flex-1 truncate font-mono">{file.name}</span>
          <span className="text-gray-400">{formatFileSize(file.size)}</span>
        </div>
      ))}
      {files.length > MAX_LISTED_FILES && (
        <div className="px-4 py-1 pl-16 text-xs text-gray-400 italic">
          ...and {files.length - MAX_LISTED_FILES} more files
        </div>
      )}
    </div>
  );
}
