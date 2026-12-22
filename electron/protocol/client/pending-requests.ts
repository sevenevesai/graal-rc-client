export interface PendingRequest<Reply, Key> {
  readonly key: Key;
  resolve(reply: Reply): void;
  reject(error: Error): void;
}

/**
 * Requests that wait for a reply packet. Replies carry no request id, so each reply handler
 * decides which waiting request it answers. Settling a request, by reply or by timeout, removes it.
 */
export class PendingRequests<Reply, Key = string> {
  /** In the order they were sent. */
  private readonly requests = new Set<PendingRequest<Reply, Key>>();

  get size(): number {
    return this.requests.size;
  }

  add(key: Key, timeoutMs: number, timeoutMessage: string): Promise<Reply> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => request.reject(new Error(timeoutMessage)), timeoutMs);
      const settle = () => {
        clearTimeout(timer);
        this.requests.delete(request);
      };
      const request: PendingRequest<Reply, Key> = {
        key,
        resolve: (reply) => {
          settle();
          resolve(reply);
        },
        reject: (error) => {
          settle();
          reject(error);
        },
      };
      this.requests.add(request);
    });
  }

  /** Like `add`, but first rejects requests for the same key, whose reply could not be told apart. */
  replace(key: Key, timeoutMs: number, timeoutMessage: string): Promise<Reply> {
    for (const request of this.matching((other) => other === key)) {
      request.reject(new Error('Request superseded'));
    }
    return this.add(key, timeoutMs, timeoutMessage);
  }

  /** The longest-waiting request whose key matches. */
  find(matches: (key: Key) => boolean): PendingRequest<Reply, Key> | undefined {
    return this.matching(matches)[0];
  }

  /** The longest-waiting request. */
  oldest(): PendingRequest<Reply, Key> | undefined {
    return this.all()[0];
  }

  matching(matches: (key: Key) => boolean): Array<PendingRequest<Reply, Key>> {
    return this.all().filter((request) => matches(request.key));
  }

  /** A snapshot, so requests can be settled while iterating. */
  all(): Array<PendingRequest<Reply, Key>> {
    return [...this.requests];
  }
}
