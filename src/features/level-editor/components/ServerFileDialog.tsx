import { useCallback, useEffect, useState } from 'react';
import { invoke } from '../../../lib/ipc';
import { errorText } from '../hooks/error-text';
import { joinPath } from '../level/cells';
import { Icon } from './Icon';
import { ModalFrame } from './ModalFrame';

interface FolderEntry {
  name: string;
  isDirectory: boolean;
}

/** The top folders of everything the account has rights to, like the root of the file browser. */
async function listRootFolders(): Promise<FolderEntry[]> {
  const result = await invoke('file-browser-init');
  if (!result.success) throw new Error(result.error);
  const topFolders = new Set(result.folders.map((folder) => folder.split('/')[0]));
  topFolders.delete('');
  return [...topFolders].map((name) => ({ name, isDirectory: true }));
}

async function listFolder(path: string): Promise<FolderEntry[]> {
  if (path === '') return listRootFolders();
  const result = await invoke('file-browser-list', { path });
  if (!result.success) throw new Error(result.error);
  return result.entries;
}

function compareEntries(a: FolderEntry, b: FolderEntry): number {
  if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

interface ServerFileDialogProps {
  title: string;
  icon: string;
  fileIcon: string;
  initialFolder: string;
  accepts: (fileName: string) => boolean;
  onPick: (path: string) => void;
  onClose: () => void;
}

/** Lets the user pick a file on the server. */
export function ServerFileDialog(props: ServerFileDialogProps) {
  const { title, icon, fileIcon, initialFolder, accepts, onPick, onClose } = props;
  const [folder, setFolder] = useState(initialFolder);
  /** Null while the folder loads. */
  const [entries, setEntries] = useState<FolderEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    listFolder(folder)
      .then((listed) => {
        if (isCurrent) setEntries(listed);
      })
      .catch((listError: unknown) => {
        if (!isCurrent) return;
        setEntries([]);
        setError(errorText(listError));
      });
    return () => {
      isCurrent = false;
    };
  }, [folder]);

  const openFolder = useCallback((path: string) => {
    setEntries(null);
    setError(null);
    setFolder(path);
  }, []);

  const shown = entries
    ?.filter((entry) => entry.isDirectory || accepts(entry.name))
    .sort(compareEntries);

  return (
    <ModalFrame
      icon={icon}
      title={title}
      subtitle={`/${folder}`}
      size="w-[480px] max-h-[70vh]"
      onClose={onClose}
    >
      <div className="flex-1 overflow-auto">
        {!shown && <div className="p-4 text-slate-500 text-sm">Loading…</div>}
        {shown && folder !== '' && (
          <button
            onClick={() => openFolder(folder.split('/').slice(0, -1).join('/'))}
            className="w-full text-left px-4 py-2 hover:bg-slate-800 text-sm flex items-center gap-2 text-slate-400"
          >
            <Icon name="arrow_upward" /> ..
          </button>
        )}
        {shown?.map(({ name, isDirectory }) => (
          <button
            key={name}
            onClick={() => (isDirectory ? openFolder : onPick)(joinPath(folder, name))}
            className="w-full text-left px-4 py-2 hover:bg-slate-800 text-sm flex items-center gap-2"
          >
            <Icon
              name={isDirectory ? 'folder' : fileIcon}
              className={`text-base ${isDirectory ? 'text-amber-400' : 'text-sky-400'}`}
            />
            {name}
          </button>
        ))}
        {error && <div className="p-4 text-amber-400 text-sm">{error}</div>}
        {!error && shown?.length === 0 && (
          <div className="p-4 text-slate-500 text-sm">Nothing to open here.</div>
        )}
      </div>
    </ModalFrame>
  );
}
