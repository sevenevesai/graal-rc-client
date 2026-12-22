import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PendingRequests } from '../../electron/protocol/client/pending-requests';

describe('PendingRequests', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('settles a request once and forgets it', async () => {
    const requests = new PendingRequests<string>();
    const reply = requests.add('a', 1000, 'too late');
    requests.find((key) => key === 'a')?.resolve('yes');
    await expect(reply).resolves.toBe('yes');
    expect(requests.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects a request that gets no reply in time', async () => {
    const requests = new PendingRequests<string>();
    const reply = expect(requests.add('a', 1000, 'too late')).rejects.toThrow('too late');
    await vi.advanceTimersByTimeAsync(1000);
    await reply;
    expect(requests.size).toBe(0);
  });

  it('answers requests for the same key in the order they were made', async () => {
    const requests = new PendingRequests<number>();
    const replies = [requests.add('a', 1000, ''), requests.add('a', 1000, '')];
    requests.find((key) => key === 'a')?.resolve(1);
    requests.find((key) => key === 'a')?.resolve(2);
    await expect(Promise.all(replies)).resolves.toEqual([1, 2]);
  });

  it('replace rejects only earlier requests for the same key', async () => {
    const requests = new PendingRequests<string>();
    const first = expect(requests.replace('a', 1000, '')).rejects.toThrow('Request superseded');
    const other = requests.replace('b', 1000, '');
    const second = requests.replace('a', 1000, '');
    await first;
    for (const request of requests.all()) request.resolve(request.key);
    await expect(Promise.all([other, second])).resolves.toEqual(['b', 'a']);
  });
});
