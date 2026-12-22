import type { NCClient } from '../protocol/client/nc-client';
import type { RCClient } from '../protocol/client/rc-client';
import type { ServerInfo } from '../../shared/server';

export interface Connection {
  readonly server: ServerInfo;
  readonly rc: RCClient;
  /** Null until the NPC-Server login finishes, or for good when the account has no NC rights. */
  nc: NCClient | null;
  /** Lets background work and late socket events detect that they belong to an older connection. */
  readonly connectionId: number;
  readonly account: string;
}

/** The one active server connection. Handlers read it per request; never cache `current`. */
export const session: { current: Connection | null } = { current: null };
