import { app } from 'electron';
import * as fs from 'node:fs';
import path from 'node:path';
import { perfSpan } from '../../shared/perf/metrics';
import { log } from '../logger';
import { session } from './state';
import { ensureAutomationService, ensureSyncService, fireHook } from './workspace';

type SyncWorkspaces = Record<string, { workspacePath: string; lastUsed: number }>;

const storePath = () => path.join(app.getPath('userData'), 'sync-workspaces.json');

function load(): SyncWorkspaces {
  try {
    if (fs.existsSync(storePath())) return JSON.parse(fs.readFileSync(storePath(), 'utf-8'));
  } catch (error) {
    log(`[Sync] Could not read saved workspaces: ${error}`);
  }
  return {};
}

function save(workspaces: SyncWorkspaces): void {
  try {
    fs.writeFileSync(storePath(), JSON.stringify(workspaces, null, 2), 'utf-8');
  } catch (error) {
    log(`[Sync] Could not save workspaces: ${error}`);
  }
}

/** The local folder last used for a server, or null. Forgets folders that no longer exist. */
export function getSavedWorkspace(serverName: string): string | null {
  const workspaces = load();
  const workspacePath = workspaces[serverName]?.workspacePath;
  if (!workspacePath) return null;
  if (fs.existsSync(workspacePath)) return workspacePath;

  log(`[Sync] Saved workspace no longer exists: ${workspacePath}`);
  delete workspaces[serverName];
  save(workspaces);
  return null;
}

export function saveWorkspace(serverName: string, workspacePath: string): void {
  save({ ...load(), [serverName]: { workspacePath, lastUsed: Date.now() } });
}

/** Restart sync watchers and automation for the connected server if they were on last time. */
export async function resumeSavedWorkspace(): Promise<void> {
  const connection = session.current;
  if (!connection) return;
  const { name } = connection.server;
  const endSpan = perfSpan('sync.resumeWorkspace', name);

  try {
    const workspacePath = getSavedWorkspace(name);
    if (!workspacePath) return;

    const { scripts, files } = ensureSyncService(connection).restore(workspacePath);
    ensureAutomationService(connection, workspacePath);
    fireHook('onConnected');
    fireHook('onNCConnected');
    saveWorkspace(name, workspacePath);
    log(
      `[Sync] Resuming ${workspacePath} (scripts: ${scripts.isEnabled}, files: ${files.isEnabled})`,
    );
    await Promise.all([scripts.resume(), files.resume()]);
  } catch (error) {
    log(`[Sync] Could not resume the saved workspace: ${error}`);
  } finally {
    endSpan();
  }
}
