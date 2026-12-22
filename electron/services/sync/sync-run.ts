import type { SyncProgress, SyncResult } from '../../../shared/sync';

/** The result of a sync that had nothing to do. */
export function emptyResult(): SyncResult {
  return { success: true, downloaded: 0, skipped: 0, errors: [], retried: 0, duration: 0 };
}

export function failedResult(error: string): SyncResult {
  return { ...emptyResult(), success: false, errors: [error] };
}

/** Counts one sync from the server: reported live as progress, summed up as its result. */
export class SyncRun {
  private readonly startedAt = Date.now();
  private readonly errors: string[] = [];
  private retried = 0;
  private readonly progress: SyncProgress = {
    phase: 'running',
    step: 'Starting...',
    currentItem: '',
    itemsCompleted: 0,
    itemsTotal: 0,
    downloaded: 0,
    skipped: 0,
    errors: 0,
  };

  constructor(
    private readonly signal: AbortSignal,
    private readonly report: (progress: SyncProgress) => void,
  ) {}

  get downloaded(): number {
    return this.progress.downloaded;
  }

  /**
   * Show what the sync is doing now. Throws once the connection has closed: without that, a sync
   * of thousands of items would fail and retry each one, then count as a recent, complete sync.
   */
  update(changes: Partial<SyncProgress>): void {
    this.signal.throwIfAborted();
    Object.assign(this.progress, changes);
    this.report({ ...this.progress });
  }

  startItem(name: string): void {
    this.update({ currentItem: name, itemsCompleted: this.progress.itemsCompleted + 1 });
  }

  recordDownload(retries: number): void {
    this.progress.downloaded++;
    if (retries > 0) this.retried++;
  }

  recordSkip(): void {
    this.progress.skipped++;
  }

  recordError(item: string, error: unknown): void {
    this.progress.errors++;
    this.errors.push(`${item}: ${error}`);
  }

  complete(): SyncResult {
    this.update({ phase: 'complete' });
    return this.result(true);
  }

  fail(error: unknown): SyncResult {
    this.errors.push(String(error));
    this.report({ ...this.progress, phase: 'error' });
    return this.result(false);
  }

  private result(success: boolean): SyncResult {
    const { downloaded, skipped } = this.progress;
    return {
      success,
      downloaded,
      skipped,
      errors: this.errors,
      retried: this.retried,
      duration: Date.now() - this.startedAt,
    };
  }
}
