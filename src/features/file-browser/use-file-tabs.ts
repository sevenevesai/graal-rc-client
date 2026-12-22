import { useCallback, useState } from 'react';
import type * as Monaco from 'monaco-editor';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { decodeText, encodeText } from './file-content';
import { isImage } from './file-types';
import { serverFileName } from './paths';
import type { FileBrowserSavedState, FileTab, TextTab } from './saved-state';

export const hasUnsavedChanges = (tab: FileTab) =>
  tab.type === 'text' && tab.text !== tab.savedText;

function createTab(path: string, data: string): FileTab {
  const name = serverFileName(path);
  if (isImage(name)) return { type: 'image', path, name, data };
  const text = decodeText(data);
  return { type: 'text', path, name, text, savedText: text };
}

/** Server files opened from the list. Their content is held here, so tabs keep unsaved edits. */
export function useFileTabs(
  saved: FileBrowserSavedState | undefined,
  onError: (message: string) => void,
) {
  const [tabs, setTabs] = useState<FileTab[]>(saved?.openTabs ?? []);
  const [activePath, setActivePath] = useState<string | null>(saved?.activeTabPath ?? null);
  const [closeRequest, setCloseRequest] = useState<FileTab | null>(null);

  const updateText = useCallback((path: string, change: Partial<TextTab>) => {
    setTabs((prev) =>
      prev.map((tab) => (tab.path === path && tab.type === 'text' ? { ...tab, ...change } : tab)),
    );
  }, []);

  const open = async (path: string) => {
    if (!tabs.some((tab) => tab.path === path)) {
      const result = await invoke('file-browser-download', { path });
      if (!result.success) {
        onError(result.error);
        return;
      }
      const opened = createTab(path, result.data);
      // Opened twice in a row, the file may have a tab by now.
      setTabs((prev) => (prev.some((tab) => tab.path === path) ? prev : [...prev, opened]));
    }
    setActivePath(path);
  };

  const close = (path: string) => {
    const index = tabs.findIndex((tab) => tab.path === path);
    setTabs((prev) => prev.filter((tab) => tab.path !== path));
    if (activePath === path) setActivePath(tabs[index - 1]?.path ?? null);
    setCloseRequest(null);
  };

  /** Close a tab, asking first when it has unsaved changes. */
  const requestClose = (tab: FileTab) => {
    if (hasUnsavedChanges(tab)) setCloseRequest(tab);
    else close(tab.path);
  };

  const save = useStableCallback(async (path: string, text: string) => {
    let data: string;
    try {
      data = encodeText(text);
    } catch (error) {
      onError(String(error));
      return;
    }
    const result = await invoke('file-browser-upload', { path, data });
    if (result.success) updateText(path, { savedText: text });
    else onError(result.error);
  });

  const editText = useCallback(
    (path: string, text: string) => updateText(path, { text }),
    [updateText],
  );

  const keepViewState = useCallback(
    (path: string, viewState: Monaco.editor.ICodeEditorViewState) =>
      updateText(path, { viewState }),
    [updateText],
  );

  return {
    tabs,
    active: tabs.find((tab) => tab.path === activePath) ?? null,
    /** Show a tab, or the file list for null. */
    activate: setActivePath,
    open,
    requestClose,
    /** The tab waiting for the user to confirm losing its changes. */
    closeRequest,
    confirmClose: () => closeRequest && close(closeRequest.path),
    cancelClose: () => setCloseRequest(null),
    save,
    editText,
    keepViewState,
  };
}

export type FileTabs = ReturnType<typeof useFileTabs>;
