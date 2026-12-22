import { useState } from 'react';
import type { ScriptKind } from '../../../shared/scripts';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import type { Confirm } from '../use-confirm';
import { loadScript, saveScript, type LoadedScript } from './script-requests';
import {
  changeTab,
  closeTab,
  findTab,
  openTab,
  withEdit,
  withSaved,
  type ScriptTab,
  type ScriptTabs,
} from './script-tabs';
import type { SaveResults } from './use-save-results';

/** Offset of a popped-out window from the main one, so both stay visible. */
const POPUP_OFFSET_PX = 100;

interface ScriptTabsOptions {
  readonly openInWindow: boolean;
  readonly confirm: Confirm;
  readonly saveResults: SaveResults;
  readonly mayOverwrite: (kind: ScriptKind, tab: ScriptTab, script: string) => Promise<boolean>;
}

/**
 * Open tabs of one script kind. Every action names its script instead of using the active one: an
 * editor reports its scroll position while unmounting, when another tab is already active.
 */
export function useScriptTabs<T extends ScriptTab>(
  kind: ScriptKind,
  hasUnsavedWork: (tab: T) => boolean,
  { openInWindow, confirm, saveResults, mayOverwrite }: ScriptTabsOptions,
) {
  const [state, setState] = useState<ScriptTabs<T>>({ tabs: [], active: null });

  const change = useStableCallback((name: string, edit: (tab: T) => T) =>
    setState((prev) => changeTab(prev, name, edit)),
  );

  const confirmLoss = async (name: string, message: string, confirmText: string) => {
    const tab = findTab(state, name);
    if (!tab || !hasUnsavedWork(tab)) return true;
    return confirm({ title: 'Unsaved Changes', message, confirmText });
  };

  const open = useStableCallback(
    async (
      name: string,
      createTab: (loaded: LoadedScript) => T,
      { forceTab = false }: { forceTab?: boolean } = {},
    ): Promise<void> => {
      if (findTab(state, name)) {
        setState((prev) => ({ ...prev, active: name }));
        return;
      }
      if (openInWindow && !forceTab) {
        await invoke('create-popup-window', { type: kind, name });
        return;
      }
      const loaded = await loadScript(kind, name);
      if (loaded.success) setState((prev) => openTab(prev, createTab(loaded)));
      else console.error(`Could not load ${kind} "${name}": ${loaded.error}`);
    },
  );

  /** Resolves true only once the script is on the server, so the editor can keep its marker. */
  const save = useStableCallback(
    async (name: string, script: string, newImage?: string): Promise<boolean> => {
      const tab = findTab(state, name);
      if (!tab || !(await mayOverwrite(kind, tab, script))) return false;
      const image = newImage ?? tab.image ?? '';

      saveResults.tracker.expect(kind, name);
      const result = await saveScript(kind, name, { script, image });
      if (!result.success) {
        saveResults.tracker.forget();
        saveResults.reportFailure(kind, name, `Could not save: ${result.error}`);
        return false;
      }
      change(name, (current) => ({ ...withSaved(current, script), image }));
      return true;
    },
  );

  const close = useStableCallback(async (name: string): Promise<void> => {
    if (await confirmLoss(name, `Close "${name}" without saving?`, 'Close')) {
      setState((prev) => closeTab(prev, name));
    }
  });

  /** Move a tab into its own window, which loads the script from the server again. */
  const popOut = useStableCallback(async (name: string): Promise<void> => {
    const message = `"${name}" opens in the new window as it is on the server. Discard your edits?`;
    if (!(await confirmLoss(name, message, 'Discard and open'))) return;
    const bounds = await invoke('get-main-window-bounds');
    const position = bounds
      ? { x: bounds.x + POPUP_OFFSET_PX, y: bounds.y + POPUP_OFFSET_PX }
      : undefined;
    await invoke('create-popup-window', { type: kind, name, ...position });
    setState((prev) => closeTab(prev, name));
  });

  return {
    ...state,
    change,
    open,
    save,
    close,
    popOut,
    edit: useStableCallback((name: string, script: string) =>
      change(name, (tab) => withEdit(tab, script)),
    ),
    /** Show an open tab, or the list when null. */
    select: useStableCallback((name: string | null) =>
      setState((prev) => ({ ...prev, active: name })),
    ),
    /** Take over a script from its own window. */
    dock: useStableCallback((tab: T) => setState((prev) => openTab(prev, tab))),
    reset: useStableCallback(() => setState({ tabs: [], active: null })),
  };
}

export type ScriptTabsState<T extends ScriptTab> = ReturnType<typeof useScriptTabs<T>>;
