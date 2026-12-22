import * as parcelWatcher from '@parcel/watcher';
import { log } from '../../logger';

/**
 * Without an explicit backend, @parcel/watcher looks for watchman by spawning a shell on the main
 * thread, which can freeze the app for seconds. macOS keeps the default, because there FSEvents is
 * picked before that check.
 */
const BACKENDS: Partial<Record<NodeJS.Platform, parcelWatcher.BackendType>> = {
  win32: 'windows',
  linux: 'inotify',
};
const IGNORED_FOLDERS = ['.graal-sync', '.git', 'node_modules'];

interface WatchListener {
  /** A file or folder was created or changed. Deletions are not reported. */
  onChange(filePath: string): void;
  onError(error: Error): void;
}

/**
 * Watches folders recursively with one native subscription each. Watching every file separately
 * takes thousands of handles and blocks the main thread on each start.
 */
export class FolderWatcher {
  private subscriptions: parcelWatcher.AsyncSubscription[] = [];
  /** Grows with every stop, so that subscriptions and events arriving late can be recognised. */
  private generation = 0;
  private active = false;

  get isActive(): boolean {
    return this.active;
  }

  async start(folders: readonly string[], listener: WatchListener): Promise<void> {
    if (this.active) return;
    this.active = true;
    const { generation } = this;
    const isStale = () => generation !== this.generation;

    for (const folder of folders) {
      try {
        const subscription = await parcelWatcher.subscribe(
          folder,
          (error, events) => {
            if (isStale()) return;
            if (error) listener.onError(error);
            else {
              for (const event of events) {
                if (event.type !== 'delete') listener.onChange(event.path);
              }
            }
          },
          { ignore: IGNORED_FOLDERS, backend: BACKENDS[process.platform] },
        );
        if (isStale()) {
          await release(subscription);
          return;
        }
        this.subscriptions.push(subscription);
      } catch (error) {
        log(`[Sync] Could not watch ${folder}: ${error}`);
      }
    }
  }

  async stop(): Promise<void> {
    this.generation++;
    this.active = false;
    const released = this.subscriptions;
    this.subscriptions = [];
    await Promise.all(released.map(release));
  }
}

async function release(subscription: parcelWatcher.AsyncSubscription): Promise<void> {
  try {
    await subscription.unsubscribe();
  } catch (error) {
    log(`[Sync] Could not release a folder watcher: ${error}`);
  }
}
