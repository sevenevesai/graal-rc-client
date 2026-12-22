import { EditableFileList } from './EditableFileList';
import { EmptyServerFolder, NoFilterMatches } from './EmptyFolder';
import { serverFileMenu } from './file-menus';
import { isLevel, isPreviewable } from './file-types';
import { countLabel } from '../../lib/format';
import { joinServerPath, parentFolder, serverFileName } from './paths';
import { PreviewButton } from './PreviewButton';
import type { FileEntry } from './types';
import type { FileBrowser } from './use-file-browser';

interface ServerFileListProps {
  browser: FileBrowser;
  onOpenInLevelEditor?: (path: string) => void;
}

export function ServerFileList({ browser, onOpenInLevelEditor }: ServerFileListProps) {
  const { server, filter, downloads, tabs, drag } = browser;
  const { listing } = server;
  const { folder } = listing;
  const pathOf = (entry: FileEntry) => joinServerPath(folder, entry.name);
  const { downloading } = downloads;
  const isBusyHere = downloading !== null && parentFolder(downloading) === folder;
  const busyName = isBusyHere ? serverFileName(downloading) : null;

  return (
    <EditableFileList
      pane="server"
      listing={listing}
      drag={drag}
      highlightedName={browser.highlightedName}
      busyName={busyName}
      empty={
        filter.query ? (
          <NoFilterMatches filter={filter} fileCount={listing.files.length} />
        ) : (
          <EmptyServerFolder
            folder={folder}
            subfolderCount={listing.entries.length - listing.files.length}
          />
        )
      }
      details={(entry) => (
        <>
          <div className="w-10 flex items-center justify-center">
            {isPreviewable(entry.name) && <PreviewButton path={pathOf(entry)} />}
          </div>
          <div
            className={`w-20 text-center text-xs font-mono ${
              entry.permissions?.includes('w')
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-gray-400'
            }`}
          >
            {entry.permissions}
          </div>
        </>
      )}
      menu={({ entry, targets }, actions) =>
        serverFileMenu({
          ...actions,
          onDownload: () => void downloads.download(targets.map(pathOf)),
          onOpenInLevelEditor:
            onOpenInLevelEditor && targets.length === 1 && isLevel(entry.name)
              ? () => onOpenInLevelEditor(pathOf(entry))
              : undefined,
        })
      }
      deletePrompt={(count) => `Delete ${countLabel(count, 'file')} from the server?`}
      dragPayload={(targets) => ({
        from: 'server',
        folder,
        names: targets.map((entry) => entry.name),
      })}
      onOpen={(entry) => void tabs.open(pathOf(entry))}
      onRename={(name, newName) => void server.rename(name, newName)}
      onDelete={(names) => void server.remove(names)}
    />
  );
}
