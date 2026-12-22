import type { SyncEvent } from '../../shared/sync';
import type { Connection } from '../session/state';
import { FileSync } from './sync/file-sync';
import { ScriptSync } from './sync/script-sync';
import type { SyncListeners } from './sync/sync-area';
import { SyncEvents } from './sync/sync-events';

interface SyncServiceListeners extends SyncListeners {
  onEvent(event: SyncEvent): void;
}

/**
 * Two-way sync between a server and a local workspace folder, for one connection. Scripts and
 * files are set up and switched on separately.
 */
export class SyncService {
  readonly scripts: ScriptSync;
  readonly files: FileSync;
  private readonly events: SyncEvents;

  constructor(connection: Connection, listeners: SyncServiceListeners) {
    this.events = new SyncEvents((event) => listeners.onEvent(event));
    const context = { connection, events: this.events, listeners };
    this.scripts = new ScriptSync(context);
    this.files = new FileSync(context);
  }

  /** Load what a workspace was set up for before, without starting anything. */
  restore(workspacePath: string): this {
    this.scripts.restore(workspacePath);
    this.files.restore(workspacePath);
    return this;
  }

  dispose(): void {
    this.events.close();
    this.scripts.dispose();
    this.files.dispose();
  }
}
