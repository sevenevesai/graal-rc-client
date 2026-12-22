import type { HookEventName } from '../../shared/automation';
import { sendToMainWindow } from '../app/windows';
import { AutomationService } from '../services/automation-service';
import { SyncService } from '../services/sync-service';
import type { Connection } from './state';

/**
 * Services tied to the user's local sync folder. They are created on first use for a connection
 * and disposed by `disposeWorkspace` when it ends.
 */
export const workspace: {
  sync: SyncService | null;
  automation: AutomationService | null;
  /** Top-level server folders, fetched once per connection for the Sync panel. */
  serverFolders: string[] | null;
} = {
  sync: null,
  automation: null,
  serverFolders: null,
};

export function ensureSyncService(connection: Connection): SyncService {
  workspace.sync ??= new SyncService(connection, {
    onEvent: (event) => sendToMainWindow('sync-event', event),
    // Both handle their own errors, and sync does not wait for them.
    onPull: (pull) => void workspace.automation?.handleSyncPull(pull),
    onPush: (push) => void workspace.automation?.handleSyncPush(push),
  });
  return workspace.sync;
}

/** Start automation in a workspace folder, replacing the one of another folder. */
export function ensureAutomationService(connection: Connection, workspacePath: string): void {
  if (workspace.automation?.workspace.path === workspacePath) return;
  workspace.automation?.dispose();
  workspace.automation = new AutomationService(
    { path: workspacePath, serverName: connection.server.name, account: connection.account },
    {
      onStatus: (status) => sendToMainWindow('automation-event', { status }),
      onGitInfoChanged: () => sendToMainWindow('git-event', { type: 'git-info-changed' }),
    },
  );
}

/** Run the user's hook for an event without making the caller wait for it or fail with it. */
export function fireHook(event: HookEventName, variables?: Record<string, string>): void {
  void workspace.automation?.runHook(event, variables);
}

const DISCONNECT_HOOK_TIMEOUT_MS = 5000;

export async function disposeWorkspace(): Promise<void> {
  const { sync, automation } = workspace;
  workspace.sync = null;
  workspace.automation = null;
  workspace.serverFolders = null;

  sync?.dispose();
  if (automation) {
    await Promise.race([
      automation.runHook('onDisconnected'),
      new Promise((resolve) => setTimeout(resolve, DISCONNECT_HOOK_TIMEOUT_MS)),
    ]);
    automation.dispose();
  }
}
