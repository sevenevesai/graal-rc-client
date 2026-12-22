/** A job that runs one at a time and that a separate request can cancel. */
export class CancellableTask {
  private controller: AbortController | null = null;

  /** Starting again cancels a run that is still in progress. */
  async run<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    try {
      return await work(controller.signal);
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  cancel(): void {
    this.controller?.abort();
  }
}
