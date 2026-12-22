import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import path from 'node:path';
import { perfSpan } from '../../../shared/perf/metrics';

/** Editors save in several steps, so a file has to be quiet this long before it is uploaded. */
const UPLOAD_DEBOUNCE_MS = 500;
/** How long file-system events for a file that was just downloaded are ignored. */
const DOWNLOAD_GUARD_MS = 3000;

const md5 = (content: string | Buffer) => createHash('md5').update(content).digest('hex');

/** Tells the user's edits from other file-system events, and hands each edit on once. */
export class LocalChanges {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly recentDownloads = new Set<string>();
  /**
   * Content the server is known to have, by local path. It outlives watcher restarts: an event for
   * a file that a sync wrote can still arrive after the watcher is back.
   */
  private readonly knownHashes = new Map<string, string>();

  constructor(private readonly onEdit: (filePath: string) => void) {}

  /** Handle a file-system event. */
  report(filePath: string): void {
    if (this.recentDownloads.has(filePath)) return;
    clearTimeout(this.timers.get(filePath));
    this.timers.set(
      filePath,
      setTimeout(() => {
        this.timers.delete(filePath);
        if (!this.recentDownloads.has(filePath) && this.hasNewContent(filePath)) {
          this.onEdit(filePath);
        }
      }, UPLOAD_DEBOUNCE_MS),
    );
  }

  /** Call after writing a file from the server, so that it does not count as an edit. */
  markDownloaded(filePath: string, content: string | Buffer): void {
    this.knownHashes.set(filePath, md5(content));
    this.recentDownloads.add(filePath);
    setTimeout(() => this.recentDownloads.delete(filePath), DOWNLOAD_GUARD_MS);
  }

  /** Call after a failed upload, so that saving the same content again tries once more. */
  forget(filePath: string): void {
    this.knownHashes.delete(filePath);
  }

  cancelPending(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  /** Reading a file, or saving it unchanged, also raises events. */
  private hasNewContent(filePath: string): boolean {
    const endSpan = perfSpan('sync.hasNewContent', path.basename(filePath));
    try {
      const hash = md5(fs.readFileSync(filePath));
      if (this.knownHashes.get(filePath) === hash) return false;
      this.knownHashes.set(filePath, hash);
      return true;
    } catch {
      // Deleted or locked again since the event. Deletions are never sent to the server.
      return false;
    } finally {
      endSpan();
    }
  }
}
