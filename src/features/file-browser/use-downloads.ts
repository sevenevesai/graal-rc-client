import { useState } from 'react';
import { invoke } from '../../lib/ipc';
import { serverFileName } from './paths';

/** What the main process answers when the user dismisses a file dialog. */
const DIALOG_CANCELLED = 'Cancelled';

/** Saving server files to disk through the configured download folder or a save dialog. */
export function useDownloads(
  downloadFolder: string | undefined,
  onError: (message: string) => void,
) {
  /** Path of the file being downloaded. */
  const [downloading, setDownloading] = useState<string | null>(null);

  const reportUnlessCancelled = (error: string) => {
    if (error !== DIALOG_CANCELLED) onError(error);
  };

  const saveToDisk = async (path: string, folder: string, showInExplorer: boolean) => {
    setDownloading(path);
    const file = await invoke('file-browser-download', { path });
    if (file.success) {
      const saved = await invoke('save-file-to-folder', {
        fileName: serverFileName(path),
        data: file.data,
        downloadFolder: folder,
        showInExplorer,
      });
      if (!saved.success) reportUnlessCancelled(saved.error);
    } else {
      onError(file.error);
    }
    setDownloading(null);
  };

  const download = async (paths: string[]) => {
    let folder = downloadFolder ?? '';
    if (paths.length > 1 && !folder) {
      const picked = await invoke('select-folder');
      if (!picked.success) {
        reportUnlessCancelled(picked.error);
        return;
      }
      folder = picked.data;
    }
    for (const [index, path] of paths.entries()) {
      await saveToDisk(path, folder, index === paths.length - 1);
    }
  };

  return { downloading, download };
}
