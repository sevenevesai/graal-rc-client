import { useCallback, useEffect, useState } from 'react';
import type { ScriptNames } from '../../../shared/backup';
import { invoke } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { countScripts } from './backup-config';
import type { PanelStateModel } from './use-panel-state';

/**
 * Waits before each read of the script lists. The server announces classes one by one after the
 * NPC-Server login, so the first reads can come back short.
 */
const SCRIPT_LIST_DELAYS_MS = [0, 2000, 1500, 1500, 1500];
/** With this many classes the announcements are assumed to be complete. */
const EXPECTED_CLASSES = 100;

/** Load the folders and scripts the panel offers, unless its state was restored with them. */
export function useServerLists(panel: PanelStateModel, ncConnected: boolean) {
  const { state, update, updateConfig, updateScripts } = panel;
  const [needsFolders] = useState(state.folders.length === 0);
  const [isLoading, setIsLoading] = useState(needsFolders);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!needsFolders) return;
    let isCurrent = true;
    const load = async () => {
      const result = await invoke('file-browser-get-folders');
      if (!isCurrent) return;
      if (result.success) update({ folders: result.folders });
      else setError(`Could not load the server's folders: ${result.error}`);
      setIsLoading(false);
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [needsFolders, update]);

  const [needsOutputPath] = useState(state.config.outputPath === '');
  useEffect(() => {
    if (!needsOutputPath) return;
    void invoke('backup-get-default-path').then((result) => {
      if (result.success) updateConfig({ outputPath: result.path });
    });
  }, [needsOutputPath, updateConfig]);

  const refreshScripts = useCallback(async () => {
    const scripts = await fetchScriptNames();
    updateScripts(scripts);
    return scripts;
  }, [updateScripts]);

  const hasScripts = useStableCallback(() => countScripts(state.scripts) > 0);
  useEffect(() => {
    if (!ncConnected || hasScripts()) return;
    let isCurrent = true;
    const load = async () => {
      for (const [attempt, delayMs] of SCRIPT_LIST_DELAYS_MS.entries()) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        if (!isCurrent) return;
        const { classes = [] } = await refreshScripts();
        if (attempt > 0 && classes.length >= EXPECTED_CLASSES) return;
      }
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [ncConnected, hasScripts, refreshScripts]);

  return { isLoading, error, refreshScripts };
}

/** Lists that could not be read are left out, so that the previous ones stay in place. */
async function fetchScriptNames(): Promise<Partial<ScriptNames>> {
  const [weapons, classes, npcs] = await Promise.all([
    invoke('get-weapon-list'),
    invoke('get-class-list'),
    invoke('get-npc-list'),
  ]);
  return {
    ...(weapons.success && { weapons: [...weapons.weapons].sort() }),
    ...(classes.success && { classes: [...classes.classes].sort() }),
    ...(npcs.success && { npcs: npcs.npcs.map((npc) => npc.name) }),
  };
}
