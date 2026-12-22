import { useEffect, type ReactNode } from 'react';
import type { PopupScript, ScriptKind } from '../../../shared/scripts';
import { releaseScriptModels } from '../../editor/script-models';
import type { OpenClass } from '../../features/scripts/ClassesPanel';
import type { NPCInfo, OpenNPC } from '../../features/scripts/NpcsPanel';
import type { OpenWeapon } from '../../features/scripts/WeaponsPanel';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import type { Confirm } from '../use-confirm';
import { parseFlagsText, withSavedFlags } from './npc-flags';
import { scriptLabel } from './script-label';
import type { LoadedScript } from './script-requests';
import type { ScriptTab } from './script-tabs';
import { useSaveResults } from './use-save-results';
import { useScriptConflict } from './use-script-conflict';
import { useScriptTabs } from './use-script-tabs';

interface OpenScriptsOptions {
  readonly confirm: Confirm;
  /** Open scripts in their own window instead of a tab. */
  readonly openInWindow: boolean;
  readonly showCompilerResults: boolean;
}

const isScriptModified = (tab: ScriptTab) => tab.isModified;
const isNpcModified = (npc: OpenNPC) => npc.isModified || Boolean(npc.flagsModified);

function loadedTab(name: string, { script, image }: LoadedScript): ScriptTab {
  return { name, script, serverScript: script, image, isModified: false };
}

/** An NPC known by name only, from a compiler message or a docked window. */
const unlistedNpc = (name: string): NPCInfo => ({ id: 0, name, type: '', level: '' });

/** Every open script: a set of tabs per kind, how they are saved, and the dialogs that involves. */
export function useOpenScripts({ confirm, openInWindow, showCompilerResults }: OpenScriptsOptions) {
  const saveResults = useSaveResults(showCompilerResults);
  const conflict = useScriptConflict();
  const options = { confirm, openInWindow, saveResults, mayOverwrite: conflict.mayOverwrite };
  const weapons = useScriptTabs<OpenWeapon>('weapon', isScriptModified, options);
  const classes = useScriptTabs<OpenClass>('class', isScriptModified, options);
  const npcs = useScriptTabs<OpenNPC>('npc', isNpcModified, options);

  // Editor models outlive the panel so undo history survives switching tabs. Dropping them when
  // the tab closes keeps a reopened script from inheriting the old text and undo stack.
  useEffect(() => {
    const named = (type: ScriptKind, tabs: ScriptTab[]) => tabs.map(({ name }) => ({ type, name }));
    releaseScriptModels([
      ...named('weapon', weapons.tabs),
      ...named('class', classes.tabs),
      ...named('npc', npcs.tabs),
    ]);
  }, [weapons.tabs, classes.tabs, npcs.tabs]);

  const openNpc = useStableCallback(
    async (npc: NPCInfo, { viewMode = 'script' }: { viewMode?: OpenNPC['viewMode'] } = {}) => {
      const createTab = (loaded: LoadedScript): OpenNPC => ({
        ...npc,
        ...loadedTab(npc.name, loaded),
        viewMode,
      });
      // Script windows cannot show flags.
      await npcs.open(npc.name, createTab, { forceTab: viewMode === 'flags' });
      if (viewMode === 'flags') npcs.change(npc.name, (tab) => ({ ...tab, viewMode }));
    },
  );

  const openByName = useStableCallback((kind: ScriptKind, name: string): Promise<void> => {
    if (kind === 'npc') return openNpc(unlistedNpc(name));
    const tabs = kind === 'weapon' ? weapons : classes;
    return tabs.open(name, (loaded) => loadedTab(name, loaded));
  });

  const dock = useStableCallback(({ type, name, script, serverScript, image }: PopupScript) => {
    const tab: ScriptTab = {
      name,
      script,
      serverScript,
      image,
      isModified: script !== serverScript,
    };
    if (type === 'npc') npcs.dock({ ...unlistedNpc(name), ...tab, viewMode: 'script' });
    else (type === 'weapon' ? weapons : classes).dock(tab);
  });

  const saveNpcFlags = useStableCallback(async (name: string, text: string): Promise<void> => {
    const result = await invoke('set-npc-flags', { name, flags: parseFlagsText(text) });
    if (result.success) npcs.change(name, (npc) => withSavedFlags(npc, text));
    else saveResults.reportFailure('npc', name, `Could not save flags: ${result.error}`);
  });

  const unsaved = [
    ...weapons.tabs.filter(isScriptModified).map(({ name }) => scriptLabel('weapon', name)),
    ...classes.tabs.filter(isScriptModified).map(({ name }) => scriptLabel('class', name)),
    ...npcs.tabs.filter(isNpcModified).map(({ name }) => scriptLabel('npc', name)),
  ];

  const reset = useStableCallback(() => {
    conflict.cancel();
    saveResults.tracker.reset();
    for (const tabs of [weapons, classes, npcs]) tabs.reset();
  });

  const conflictDialog: ReactNode = conflict.dialog;
  return {
    weapons,
    classes,
    npcs,
    openNpc,
    openByName,
    dock,
    saveNpcFlags,
    saveResults,
    conflictDialog,
    /** Labels of the scripts that would lose work. */
    unsaved,
    reset,
  };
}

export type OpenScripts = ReturnType<typeof useOpenScripts>;
