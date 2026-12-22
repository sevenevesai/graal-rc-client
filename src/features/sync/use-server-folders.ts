import { useCallback, useEffect, useState } from 'react';
import { invoke } from '../../lib/ipc';

/** Top-level server folders that can be synced, or null while they load. */
export function useServerFolders(): string[] | null {
  const [folders, setFolders] = useState<string[] | null>(null);

  useEffect(() => {
    const load = async () => {
      const result = await invoke('sync-get-server-folders');
      if (!result.success) console.error('[Sync] Could not load server folders:', result.error);
      setFolders(result.success ? result.folders : []);
    };
    void load();
  }, []);

  return folders;
}

/** Subfolders by parent folder, loaded when the user opens the parent. */
export function useSubfolders() {
  const [subfolders, setSubfolders] = useState<ReadonlyMap<string, string[]>>(new Map());

  const loadSubfolders = useCallback(async (folder: string) => {
    const result = await invoke('sync-get-subfolders', { folder });
    if (result.success) {
      setSubfolders((current) => new Map(current).set(folder, result.subfolders));
    } else {
      console.error(`[Sync] Could not load the subfolders of ${folder}:`, result.error);
    }
  }, []);

  return { subfolders, loadSubfolders };
}
