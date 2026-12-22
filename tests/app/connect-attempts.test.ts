import { describe, expect, it, vi } from 'vitest';
import { ConnectAttempts } from '../../src/features/connect/connect-attempts';

function pendingLogin() {
  let finish: (result: { success: boolean }) => void = () => {};
  const login = new Promise<{ success: boolean }>((resolve) => {
    finish = resolve;
  });
  return { connect: vi.fn(() => login), finish };
}

describe('ConnectAttempts', () => {
  it('returns the result of an undisturbed login', async () => {
    const disconnect = vi.fn(() => Promise.resolve());
    const attempts = new ConnectAttempts(disconnect);
    const result = await attempts.run(() => Promise.resolve({ success: true }));
    expect(result).toEqual({ success: true });
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('closes a connection that succeeds after it was cancelled', async () => {
    const disconnect = vi.fn(() => Promise.resolve());
    const attempts = new ConnectAttempts(disconnect);
    const login = pendingLogin();
    const result = attempts.run(login.connect);
    await vi.waitFor(() => expect(login.connect).toHaveBeenCalled());
    attempts.cancel();
    login.finish({ success: true });
    expect(await result).toBeNull();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('has nothing to close when a cancelled login fails', async () => {
    const disconnect = vi.fn(() => Promise.resolve());
    const attempts = new ConnectAttempts(disconnect);
    const login = pendingLogin();
    const result = attempts.run(login.connect);
    await vi.waitFor(() => expect(login.connect).toHaveBeenCalled());
    attempts.cancel();
    login.finish({ success: false });
    expect(await result).toBeNull();
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('starts the next login only after the cancelled one was closed', async () => {
    const order: string[] = [];
    const attempts = new ConnectAttempts(() => {
      order.push('disconnect');
      return Promise.resolve();
    });
    const first = pendingLogin();
    void attempts.run(first.connect);
    await vi.waitFor(() => expect(first.connect).toHaveBeenCalled());
    attempts.cancel();
    const second = attempts.run(() => {
      order.push('second login');
      return Promise.resolve({ success: true });
    });
    first.finish({ success: true });
    expect(await second).toEqual({ success: true });
    expect(order).toEqual(['disconnect', 'second login']);
  });

  it('recovers from a login that rejects', async () => {
    const attempts = new ConnectAttempts(() => Promise.resolve());
    await expect(attempts.run(() => Promise.reject(new Error('broken')))).rejects.toThrow('broken');
    expect(await attempts.run(() => Promise.resolve({ success: true }))).toEqual({ success: true });
  });
});
