const MAX_RETRIES = 2;
const RETRY_STEP_MS = 500;

export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Run `attempt` until it succeeds, with up to MAX_RETRIES more tries and a growing pause. */
export async function withRetries<T>(
  attempt: () => Promise<T>,
  isWorthRetrying: (error: unknown) => boolean = () => true,
): Promise<{ value: T; retries: number }> {
  for (let retries = 0; ; retries++) {
    try {
      return { value: await attempt(), retries };
    } catch (error) {
      if (retries === MAX_RETRIES || !isWorthRetrying(error)) throw error;
      await delay(RETRY_STEP_MS * (retries + 1));
    }
  }
}

/** Run `work` for every item in order, at most `limit` at a time. */
export async function forEachConcurrent<T>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<void>,
): Promise<void> {
  // The workers share one iterator, so each item goes to exactly one of them.
  const queue = items.values();
  const worker = async () => {
    for (const item of queue) await work(item);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
