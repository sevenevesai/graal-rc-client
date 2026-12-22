import type { NCClient } from '../protocol/client/nc-client';
import { session, type Connection } from '../session/state';

/** False for good once a session ends, so long jobs never continue on the one that replaced it. */
export function isAlive(connection: Connection): boolean {
  return session.current === connection && connection.rc.isConnected();
}

/** Looked up per script, because the NPC-Server can connect after the session starts. */
export function requireNpcServer(connection: Connection): NCClient {
  if (!connection.nc) throw new Error('NPC-Server not connected');
  return connection.nc;
}
