import { useState } from 'react';
import type { FileArchive, FileRestoreRequest, FileRestoreResults } from '../../../shared/backup';
import { invoke, onEvent } from '../../lib/ipc';
import { countLabel } from '../../lib/format';
import { FolderChecklist } from './FolderChecklist';
import { RestoreDialog, type ArchivePreviewProps } from './RestoreDialog';
import {
  DialogBody,
  DialogButton,
  DialogFooter,
  Notice,
  OverwriteToggle,
  ShortList,
} from './RestoreDialogParts';
import { RestoreSummary } from './RestoreSummary';
import type { RestoreOperations } from './use-archive-restore';

type FolderSelection = Omit<FileRestoreRequest, 'archivePath'>;

const OPERATIONS: RestoreOperations<FileArchive, FolderSelection, FileRestoreResults> = {
  chooseArchive: () => invoke('restore-files-select-archive'),
  readArchive: (archivePath) => invoke('restore-files-validate-archive', { archivePath }),
  restore: (archivePath, selection) =>
    invoke('restore-files-restore', { archivePath, ...selection }),
  cancel: () => invoke('restore-files-cancel'),
  onProgress: (listener) => onEvent('restore-files-progress', listener),
};

export function RestoreFilesDialog({ onClose }: { onClose: () => void }) {
  return (
    <RestoreDialog
      title="Restore Files from Backup"
      icon="folder"
      instructions={
        'Choose a ZIP backup file containing server files. Sensitive folders (accounts, ' +
        'database, logs, scripts) will be automatically excluded for safety.'
      }
      operations={OPERATIONS}
      renderPreview={(preview) => <FileArchivePreview {...preview} />}
      renderResults={(results) => <RestoreSummary {...results} />}
      onClose={onClose}
    />
  );
}

function FileArchivePreview(props: ArchivePreviewProps<FileArchive, FolderSelection>) {
  const { archive } = props;
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(archive.folders.map((folder) => folder.path)),
  );
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const selectedFiles = archive.folders
    .filter((folder) => selected.has(folder.path))
    .reduce((sum, folder) => sum + folder.files.length, 0);

  return (
    <>
      <DialogBody>
        <div className="space-y-6">
          <div className="text-sm text-theme-muted bg-inset-light dark:bg-inset-dark/50 rounded-lg p-3">
            <span className="font-medium">Archive:</span> {props.archiveName}
            <span className="mx-2">|</span>
            {countLabel(archive.totalFiles, 'file')} in{' '}
            {countLabel(archive.folders.length, 'folder')}
          </div>
          <ArchiveNotices archive={archive} />
          <OverwriteToggle
            label="Overwrite existing files"
            checked={overwriteExisting}
            onChange={setOverwriteExisting}
          />
          <FolderChecklist
            folders={archive.folders}
            selected={selected}
            summary={`${selected.size} selected (${selectedFiles} files)`}
            onChange={setSelected}
          />
        </div>
      </DialogBody>
      <DialogFooter
        note={`${countLabel(selected.size, 'folder')} selected (${selectedFiles} files)`}
      >
        <DialogButton label="Back" onClick={props.onBack} />
        <DialogButton
          label="Restore Selected"
          isPrimary
          disabled={selected.size === 0}
          onClick={() => props.onRestore({ selectedFolders: [...selected], overwriteExisting })}
        />
      </DialogFooter>
    </>
  );
}

function ArchiveNotices({ archive }: { archive: FileArchive }) {
  const { warnings, excludedFolders, totalExcluded, totalLargeFiles } = archive;
  const excluded = `${countLabel(totalExcluded, 'file')} in ${countLabel(excludedFolders.length, 'folder')}`;
  return (
    <>
      {warnings.length > 0 && (
        <Notice tone="warning" title="Warnings">
          <ShortList lines={warnings} noun="warnings" />
        </Notice>
      )}
      {excludedFolders.length > 0 && (
        <Notice tone="danger" title={`${excluded} excluded for safety`}>
          <ShortList
            lines={excludedFolders.map(
              (folder) => `${folder.path}/ (${folder.reason}, ${folder.fileCount} files)`,
            )}
            noun="folders"
          />
        </Notice>
      )}
      {totalLargeFiles > 0 && (
        <Notice
          tone="info"
          title={`${countLabel(totalLargeFiles, 'large file')} will use chunked upload`}
        >
          Files larger than 32KB are uploaded in chunks and may take longer.
        </Notice>
      )}
    </>
  );
}
