import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptsStatus, SyncEvent, SyncProgress } from '../../shared/sync';
import { PROGRESS_INTERVAL_MS, SyncEvents } from '../../electron/services/sync/sync-events';

const progress = (itemsCompleted: number): SyncEvent => ({
  type: 'scripts-progress',
  data: { itemsCompleted } as SyncProgress,
});
const status: SyncEvent = { type: 'scripts-status', data: {} as ScriptsStatus };

describe('SyncEvents', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('rate-limits progress to the latest value per interval', () => {
    const sent: SyncEvent[] = [];
    const events = new SyncEvents((event) => sent.push(event));
    for (let i = 1; i <= 300; i++) events.emit(progress(i));
    vi.advanceTimersByTime(PROGRESS_INTERVAL_MS * 3);

    expect(sent.length).toBeLessThanOrEqual(3);
    const last = sent[sent.length - 1];
    expect(last.type === 'scripts-progress' && last.data.itemsCompleted).toBe(300);
  });

  it('flushes waiting progress before the next other event, keeping their order', () => {
    const sent: SyncEvent[] = [];
    const events = new SyncEvents((event) => sent.push(event));
    for (let i = 1; i <= 300; i++) events.emit(progress(i));
    events.emit(status);

    const statusAt = sent.findIndex((e) => e.type === 'scripts-status');
    expect(statusAt).toBeGreaterThan(0);
    const before = sent[statusAt - 1];
    expect(before.type === 'scripts-progress' && before.data.itemsCompleted).toBe(300);
  });

  it('sends nothing after close', () => {
    const sent: SyncEvent[] = [];
    const events = new SyncEvents((event) => sent.push(event));
    events.emit(progress(1));
    events.emit(progress(2));
    events.close();
    vi.advanceTimersByTime(PROGRESS_INTERVAL_MS * 3);
    expect(sent).toHaveLength(1);
  });
});
