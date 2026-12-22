import { countLabel } from '../../lib/format';
import type { FileFilter } from './use-file-filter';

function EmptyMessage({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <>
      <span className="material-icons-round text-4xl mb-2 block">{icon}</span>
      <p>{title}</p>
      {hint && <p className="text-xs mt-1">{hint}</p>}
    </>
  );
}

export function NoFilterMatches({ filter, fileCount }: { filter: FileFilter; fileCount: number }) {
  return (
    <>
      <EmptyMessage
        icon="search_off"
        title={`No files match "${filter.query}"`}
        hint={`${countLabel(fileCount, 'file')} in this folder`}
      />
      <button
        onClick={filter.clearAndFocus}
        className="mt-3 text-xs px-3 py-1 rounded-md bg-gray-100 dark:bg-slate-800 hover:bg-hover-light dark:hover:bg-hover-dark text-gray-600 dark:text-slate-300 transition-colors"
      >
        Clear filter
      </button>
    </>
  );
}

export function EmptyServerFolder({
  folder,
  subfolderCount,
}: {
  folder: string;
  subfolderCount: number;
}) {
  if (!folder) {
    return (
      <EmptyMessage
        icon="folder_open"
        title="Select a folder to browse"
        hint="Click a folder on the left to view its files"
      />
    );
  }
  if (subfolderCount > 0) {
    return (
      <EmptyMessage
        icon="folder"
        title="No files in this folder"
        hint={`${countLabel(subfolderCount, 'subfolder')} in tree`}
      />
    );
  }
  return (
    <EmptyMessage icon="folder_off" title="This folder is empty" hint="Drop files here to upload" />
  );
}

export function EmptyLocalFolder({ folder }: { folder: string }) {
  return (
    <EmptyMessage
      icon="folder_open"
      title={folder ? 'This folder is empty' : 'Select a local folder'}
    />
  );
}
