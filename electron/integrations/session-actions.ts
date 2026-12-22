import { log } from '../logger';
import { session } from '../session/state';

export function connectionStatus(): {
  connected: boolean;
  serverName: string | null;
  ncConnected: boolean;
} {
  return {
    connected: session.current?.rc.isConnected() ?? false,
    serverName: session.current?.server.name ?? null,
    ncConnected: Boolean(session.current?.nc),
  };
}

/** Send a line to RC chat as the logged-in account; false when there is no session or it fails. */
export async function sendChat(message: string): Promise<boolean> {
  if (!session.current) return false;
  try {
    await session.current.rc.sendMessage(message);
    return true;
  } catch (error) {
    log(`[Integrations] Could not send chat: ${error}`);
    return false;
  }
}
