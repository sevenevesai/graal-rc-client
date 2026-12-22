const CONDITION_POLL_MS = 50;

export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function waitUntil(condition: () => boolean): Promise<void> {
  while (!condition()) await delay(CONDITION_POLL_MS);
}

/** Stops waiting after `ms`. The operation itself keeps running, because requests can't be recalled. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
