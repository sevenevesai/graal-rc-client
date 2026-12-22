import { useCallback, useEffect, useState } from 'react';
import type { ScriptNames } from '../../../shared/backup';
import {
  countScripts,
  DEFAULT_CONFIG,
  NO_SCRIPTS,
  type BackupConfig,
  type BackupSection,
} from './backup-config';

export interface BackupEstimate {
  readonly files: number;
  readonly size: number;
}

export interface BackupPanelState {
  readonly serverName: string;
  readonly section: BackupSection;
  readonly config: BackupConfig;
  readonly scripts: ScriptNames;
  /** Server folders that can be backed up. */
  readonly folders: readonly string[];
  readonly expandedFolders: ReadonlySet<string>;
  readonly estimate: BackupEstimate | null;
}

export interface PanelStateModel {
  readonly state: BackupPanelState;
  readonly update: (changes: Partial<BackupPanelState>) => void;
  readonly updateConfig: (changes: Partial<BackupConfig>) => void;
  readonly updateScripts: (changes: Partial<ScriptNames>) => void;
}

/** Kept while the panel is closed, so reopening it restores the selection and loads nothing. */
let cached: BackupPanelState | null = null;

function cachedPanelState(serverName: string): BackupPanelState | null {
  return cached?.serverName === serverName ? cached : null;
}

/** A state without any server data is not kept, so that the next visit tries to load it again. */
function cachePanelState(state: BackupPanelState): void {
  if (countScripts(state.scripts) + state.folders.length > 0) cached = state;
}

export function resetBackupCache(): void {
  cached = null;
}

function initialPanelState(serverName: string): BackupPanelState {
  return {
    serverName,
    section: 'scripts',
    config: DEFAULT_CONFIG,
    scripts: NO_SCRIPTS,
    folders: [],
    expandedFolders: new Set(),
    estimate: null,
  };
}

export function usePanelState(serverName: string): PanelStateModel {
  const [state, setState] = useState<BackupPanelState>(
    () => cachedPanelState(serverName) ?? initialPanelState(serverName),
  );
  useEffect(() => cachePanelState(state), [state]);

  const update = useCallback((changes: Partial<BackupPanelState>) => {
    setState((current) => ({ ...current, ...changes }));
  }, []);
  const updateConfig = useCallback((changes: Partial<BackupConfig>) => {
    setState((current) => ({ ...current, config: { ...current.config, ...changes } }));
  }, []);
  const updateScripts = useCallback((changes: Partial<ScriptNames>) => {
    setState((current) => ({ ...current, scripts: { ...current.scripts, ...changes } }));
  }, []);
  return { state, update, updateConfig, updateScripts };
}
