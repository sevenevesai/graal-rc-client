import type { SyncEvent } from '../../../shared/sync';

/** Minimum spacing of progress events for one kind of sync. */
export const PROGRESS_INTERVAL_MS = 100;

type ProgressEvent = Extract<SyncEvent, { type: 'scripts-progress' | 'files-progress' }>;

function isProgress(event: SyncEvent): event is ProgressEvent {
  return event.type === 'scripts-progress' || event.type === 'files-progress';
}

/**
 * Sends sync events to the renderer. Progress changes with every item, dozens of times a second,
 * and each event costs a render, so only the latest one per interval goes out. Any other event
 * sends waiting progress first, which keeps the order.
 */
export class SyncEvents {
  private readonly waiting = new Map<ProgressEvent['type'], NodeJS.Timeout>();
  private readonly latest = new Map<ProgressEvent['type'], ProgressEvent>();
  private readonly lastSent = new Map<ProgressEvent['type'], number>();
  private closed = false;

  constructor(private readonly send: (event: SyncEvent) => void) {}

  emit(event: SyncEvent): void {
    if (this.closed) return;
    if (!isProgress(event)) {
      for (const type of this.waiting.keys()) this.sendLatest(type);
      this.send(event);
      return;
    }

    const { type } = event;
    this.latest.set(type, event);
    if (this.waiting.has(type)) return;
    const wait = (this.lastSent.get(type) ?? 0) + PROGRESS_INTERVAL_MS - Date.now();
    if (wait <= 0) this.sendLatest(type);
    else {
      this.waiting.set(
        type,
        setTimeout(() => this.sendLatest(type), wait),
      );
    }
  }

  close(): void {
    this.closed = true;
    for (const timer of this.waiting.values()) clearTimeout(timer);
    this.waiting.clear();
  }

  private sendLatest(type: ProgressEvent['type']): void {
    clearTimeout(this.waiting.get(type));
    this.waiting.delete(type);
    this.lastSent.set(type, Date.now());
    const event = this.latest.get(type);
    if (event) this.send(event);
  }
}
