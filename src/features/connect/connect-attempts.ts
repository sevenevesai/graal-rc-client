/**
 * Runs logins one at a time and lets the user walk away from one. The main process cannot abort a
 * login that is under way: asking it to disconnect does nothing yet, and the login still succeeds
 * a moment later. Such a late connection is closed here, and the next login waits for that, so
 * the clean-up never closes a newer connection.
 */
export class ConnectAttempts {
  private latest = 0;
  private settled: Promise<unknown> = Promise.resolve();

  constructor(private readonly disconnect: () => Promise<unknown>) {}

  /** Resolves to null when the attempt was cancelled or replaced by a newer one. */
  run<T extends { readonly success: boolean }>(connect: () => Promise<T>): Promise<T | null> {
    const attempt = ++this.latest;
    const previous = this.settled;
    const result = (async () => {
      await previous;
      if (attempt !== this.latest) return null;
      const outcome = await connect();
      if (attempt === this.latest) return outcome;
      if (outcome.success) await this.disconnect();
      return null;
    })();
    // A failure is the caller's to handle; the next attempt only waits for the end of this one.
    this.settled = result.catch(() => undefined);
    return result;
  }

  cancel(): void {
    this.latest++;
  }
}
