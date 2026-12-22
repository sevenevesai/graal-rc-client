import { invoke } from '../../lib/ipc';
import { EditableFileList } from './EditableFileList';
import { EmptyLocalFolder, NoFilterMatches } from './EmptyFolder';
import { localFileMenu } from './file-menus';
import { countLabel } from '../../lib/format';
import type { FileBrowser } from './use-file-browser';

export function LocalFileList({ browser }: { browser: FileBrowser }) {
  const { local, server, filter, transfers, drag } = browser;
  const { listing } = local;
  const serverFolder = server.listing.folder;

  return (
    <EditableFileList
      pane="local"
      listing={listing}
      drag={drag}
      empty={
        filter.query ? (
          <NoFilterMatches filter={filter} fileCount={listing.files.length} />
        ) : (
          <EmptyLocalFolder folder={listing.folder} />
        )
      }
      menu={({ entry, targets }, actions) => {
        const files = targets.filter((target) => !target.isDirectory);
        return localFileMenu({
          ...actions,
          onShowInExplorer: () => void invoke('local-fs-open-in-explorer', { path: entry.absPath }),
          onUpload:
            serverFolder && files.length > 0
              ? () => void transfers.copyToServer(files, serverFolder)
              : undefined,
        });
      }}
      deletePrompt={(count) =>
        `Permanently delete ${countLabel(count, 'item')} from this computer?`
      }
      dragPayload={(targets) => ({
        from: 'local',
        entries: targets.filter((target) => !target.isDirectory),
      })}
      onOpen={(entry) => {
        if (entry.isDirectory) void browser.openLocalFolder(entry.absPath);
      }}
      onRename={(name, newName) => void local.rename(name, newName)}
      onDelete={(names) => void local.remove(names)}
    />
  );
}
