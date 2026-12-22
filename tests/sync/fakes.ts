import * as fs from 'node:fs';
import * as os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { onTestFinished } from 'vitest';
import type { Connection } from '../../electron/session/state';
import type { SyncContext } from '../../electron/services/sync/sync-area';
import type { SyncEvents } from '../../electron/services/sync/sync-events';
import type { SyncPull, SyncPush } from '../../shared/sync';

/** A real folder, because watching and atomic writes are what these tests are about. */
export function temporaryWorkspace(): string {
  const folder = fs.realpathSync.native(
    fs.mkdtempSync(path.join(os.tmpdir(), 'graal-rc-sync-test-')),
  );
  onTestFinished(() => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));
  return folder;
}

/**
 * Enables sync and gives the watcher time to start. The native watcher reports ready slightly
 * before it listens, and on a busy machine a test's first write can fall into that gap.
 */
export async function enableWatching(sync: { enable(): Promise<unknown> }): Promise<void> {
  await sync.enable();
  await delay(250);
}

/** A context around fake clients that implement only what a test needs. */
export function fakeContext(clients: { rc?: object; nc?: object }) {
  const pulls: SyncPull[] = [];
  const pushes: SyncPush[] = [];
  const context: SyncContext = {
    connection: {
      server: { name: 'My Server' },
      account: 'player1',
      connectionId: 1,
      nc: null,
      ...clients,
    } as unknown as Connection,
    events: { emit: () => undefined } as unknown as SyncEvents,
    listeners: {
      onPull: (pull) => pulls.push(pull),
      onPush: (push) => pushes.push(push),
    },
  };
  return { context, pulls, pushes };
}
