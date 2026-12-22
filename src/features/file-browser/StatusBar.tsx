import { countLabel, formatFileSize } from '../../lib/format';
import type { FileEntry } from './types';

interface StatusBarProps {
  files: readonly FileEntry[];
  shownCount: number;
  selectedCount: number;
}

export function StatusBar({ files, shownCount, selectedCount }: StatusBarProps) {
  const isFiltered = shownCount !== files.length;
  const totalSize = files.reduce((sum, file) => sum + (file.isDirectory ? 0 : file.size), 0);

  return (
    <div className="px-4 py-1.5 border-t border-theme-border bg-surface-light dark:bg-surface-dark flex items-center justify-between text-xs text-gray-500 dark:text-slate-500">
      <span>
        {isFiltered ? `${shownCount} of ${files.length} files` : countLabel(files.length, 'file')}
        {selectedCount > 0 && ` (${selectedCount} selected)`}
      </span>
      <span>{formatFileSize(totalSize)} total</span>
    </div>
  );
}
