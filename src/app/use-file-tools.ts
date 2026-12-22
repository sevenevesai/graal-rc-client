import { useState } from 'react';
import { isStockFile, parseFilePath } from '../features/chat/file-links';
import type { FileBrowserSavedState } from '../features/file-browser/FileBrowserPanel';
import { hasUnsavedChanges } from '../features/file-browser/use-file-tabs';
import type { LevelEditorSavedState } from '../features/level-editor/LevelEditorPanel';
import { invoke } from '../lib/ipc';
import { useStableCallback } from '../lib/use-stable-callback';

/** Where the file browser should go when it opens, for links from chat. */
interface FileLink {
  readonly folder: string;
  readonly fileName?: string;
}

/** What the file browser and level editor keep while another tool is on screen. */
export function useFileTools() {
  const [link, setLink] = useState<FileLink | null>(null);
  const [browserState, setBrowserState] = useState<FileBrowserSavedState>();
  const [levelState, setLevelState] = useState<LevelEditorSavedState>();

  return {
    link,
    browserState,
    setBrowserState,
    levelState,
    setLevelState,
    /** Names of files open in the file browser that would lose work. */
    unsaved: (browserState?.openTabs ?? []).filter(hasUnsavedChanges).map(({ name }) => name),

    /**
     * Point the file browser at a file mentioned in chat. A bare file name is looked up in the
     * local index first, then with the server's `/find`, which answers in chat.
     */
    followLink: useStableCallback(async (path: string): Promise<'browser' | 'chat' | null> => {
      if (isStockFile(path)) return null;
      const { folder, fileName } = parseFilePath(path);
      if (folder !== null) {
        setLink({ folder, fileName });
        return 'browser';
      }
      const indexed = await invoke('file-index-find', { fileName });
      const found = indexed.success ? indexed.paths[0] : undefined;
      if (found) {
        setLink({ folder: found.folder || 'levels', fileName });
        return 'browser';
      }
      await invoke('send-chat', { message: `/find ${fileName}` });
      return 'chat';
    }),
    /** The linked file was found; keep the folder but do not scroll to the file again. */
    finishLink: useStableCallback(() =>
      setLink((prev) => prev && { folder: prev.folder, fileName: undefined }),
    ),
    clearLink: useStableCallback(() => setLink(null)),

    /** Download a level for the level editor. Resolves to whether it worked. */
    openLevel: useStableCallback(async (path: string): Promise<boolean> => {
      const result = await invoke('file-browser-download', { path, silent: true });
      if (!result.success) {
        console.error(`Could not open ${path} in the level editor:`, result.error);
        return false;
      }
      setLevelState({ path, content: result.data, modified: false });
      return true;
    }),

    reset: useStableCallback(() => {
      setLink(null);
      setBrowserState(undefined);
      setLevelState(undefined);
    }),
  };
}
