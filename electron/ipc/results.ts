import type { NCClient } from '../protocol/client/nc-client';
import { session, type Connection } from '../session/state';

export interface Failure {
  success: false;
  error: string;
}
export type Success<T> = { success: true } & (T extends object ? T : unknown);
export type Result<T = void> = Success<T> | Failure;

type MaybePromise<T> = T | Promise<T>;

export function failure(error: unknown): Failure {
  return { success: false, error: String(error) };
}

/**
 * Run a handler body and wrap its outcome in the `{ success, ... }` envelope. Errors become
 * `{ success: false, error }` because a rejection crossing IPC loses its type and stack.
 */
export async function attempt<T extends object | void>(
  run: () => MaybePromise<T>,
): Promise<Result<T>> {
  try {
    return { success: true, ...(await run()) } as Success<T>;
  } catch (error) {
    return failure(error);
  }
}

/** `attempt`, refused with "Not connected" when there is no RC session. */
export async function withConnection<T extends object | void>(
  run: (connection: Connection) => MaybePromise<T>,
): Promise<Result<T>> {
  const connection = session.current;
  if (!connection) return failure('Not connected');
  return attempt(() => run(connection));
}

/** `withConnection` for operations that also need the NPC-Server (scripts). */
export async function withNpcServer<T extends object | void>(
  run: (nc: NCClient, connection: Connection) => MaybePromise<T>,
): Promise<Result<T>> {
  return withConnection((connection) => {
    if (!connection.nc) throw new NpcServerUnavailable();
    return run(connection.nc, connection);
  });
}

class NpcServerUnavailable extends Error {
  /** Shown to the user as is, without the default "Error: " prefix. */
  override toString(): string {
    return 'NPC-Server not connected';
  }
}
