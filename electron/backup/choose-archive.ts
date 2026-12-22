import { dialog } from 'electron';

/** Ask the user for a backup archive. The path is null when they close the dialog. */
export async function chooseArchive(): Promise<{ path: string | null }> {
  const { filePaths } = await dialog.showOpenDialog({
    title: 'Select Backup Archive',
    properties: ['openFile'],
    filters: [{ name: 'ZIP Archives', extensions: ['zip'] }],
  });
  return { path: filePaths[0] ?? null };
}
