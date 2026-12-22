import { useEffect, useState } from 'react';
import { invoke, type IpcResult } from '../../../lib/ipc';
import { Icon } from '../components/Icon';
import { ModalFrame } from '../components/ModalFrame';
import { errorText } from '../hooks/error-text';

type WorldsTile = Extract<IpcResult<'worlds-tiles-list'>, { success: true }>['tiles'][number];

interface WorldsTilesDialogProps {
  serverName: string;
  onPick: (fullPath: string) => void;
  onClose: () => void;
}

/** Picks a tileset from the folder where the GraalOnline Worlds client keeps downloaded files. */
export function WorldsTilesDialog({ serverName, onPick, onClose }: WorldsTilesDialogProps) {
  const [serverFolders, setServerFolders] = useState<string[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  /** Null while they load. */
  const [tiles, setTiles] = useState<WorldsTile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      try {
        const result = await invoke('worlds-tiles-list', { serverName });
        if (!isCurrent) return;
        if (!result.success) throw new Error(result.error);
        setServerFolders(result.candidates);
        setSelectedFolder(result.matched);
        setTiles(result.tiles);
      } catch (loadError) {
        if (!isCurrent) return;
        setTiles([]);
        setError(errorText(loadError));
      }
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [serverName]);

  const selectFolder = async (serverFolder: string) => {
    setSelectedFolder(serverFolder);
    setTiles(null);
    setError(null);
    try {
      const result = await invoke('worlds-tiles-list-server', { serverFolder });
      if (!result.success) throw new Error(result.error);
      setTiles(result.tiles);
    } catch (listError) {
      setTiles([]);
      setError(errorText(listError));
    }
  };

  return (
    <ModalFrame
      icon="public"
      iconClassName="text-emerald-400"
      title="Worlds tiles"
      subtitle={selectedFolder ? `${selectedFolder} / levels / tiles` : 'select a server'}
      size="w-[640px] max-h-[70vh]"
      onClose={onClose}
    >
      {serverFolders.length > 0 && (
        <div className="px-3 py-2 border-b border-slate-800 flex flex-wrap gap-1">
          {serverFolders.map((folder) => (
            <button
              key={folder}
              onClick={() => void selectFolder(folder)}
              className={`px-2 py-0.5 text-[11px] rounded border ${
                folder === selectedFolder
                  ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {folder}
            </button>
          ))}
        </div>
      )}
      <div className="flex-1 overflow-auto p-2">
        {!tiles && <div className="p-4 text-slate-500 text-sm">Scanning…</div>}
        {error && <div className="p-4 text-amber-400 text-sm">{error}</div>}
        {!error && tiles?.length === 0 && (
          <div className="p-4 text-slate-500 text-sm">
            {selectedFolder
              ? `No tiles found under ${selectedFolder}/levels/tiles.`
              : 'Pick a server above to list its tiles.'}
          </div>
        )}
        <div className="grid grid-cols-2 gap-1">
          {tiles?.map((tile) => (
            <button
              key={tile.fullPath}
              onClick={() => onPick(tile.fullPath)}
              className="flex items-center gap-2 px-2 py-1.5 text-xs text-left rounded border border-slate-800 hover:border-emerald-700 hover:bg-emerald-900/10"
              title={tile.fullPath}
            >
              <Icon name="image" className="text-emerald-400 text-base shrink-0" />
              <span className="truncate flex-1">{tile.relPath}</span>
              <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                {(tile.size / 1024).toFixed(1)} KB
              </span>
            </button>
          ))}
        </div>
      </div>
    </ModalFrame>
  );
}
