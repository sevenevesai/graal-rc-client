import type { ServerInfo } from '../../shared/server';
import { perfEvent, perfSpan } from '../../shared/perf/metrics';
import { sendToMainWindow } from '../app/windows';
import { log } from '../logger';
import { isFatalDisconnect, NCClient } from '../protocol/client/nc-client';
import type { Credential } from '../protocol/connection/credential';
import type { ServerAddress } from '../protocol/connection/server-address';
import { relayChat } from './rc-events';
import { session } from './state';
import { resumeSavedWorkspace } from './sync-workspaces';

const MAX_ATTEMPTS = 3;
const FIRST_RETRY_DELAY_MS = 1000;
const ADDRESS_WAIT_MS = 2000;

interface NpcServerRequest {
  readonly server: ServerInfo;
  readonly credential: Credential;
  /** Resolves when the RC server announces the address; may stay pending forever. */
  readonly npcServerAddress: Promise<ServerAddress>;
  readonly connectionId: number;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Connect to the NPC-Server, which serves scripts. RC keeps working without it. */
export async function connectNpcServer(request: NpcServerRequest): Promise<void> {
  const isCurrent = () => session.current?.connectionId === request.connectionId;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS && isCurrent(); attempt++) {
    sendToMainWindow('nc-status', {
      status: 'connecting',
      message:
        attempt > 1
          ? `Retrying NPC-Server (${attempt}/${MAX_ATTEMPTS})...`
          : 'Connecting to NPC-Server...',
    });

    try {
      const address = await resolveAddress(request);
      if (!isCurrent()) return;
      const nc = await login(address, request.credential, attempt);
      if (!isCurrent() || !session.current) {
        nc.disconnect();
        return;
      }
      session.current.nc = nc;
      sendToMainWindow('nc-status', { status: 'connected', message: 'Connected to NPC-Server' });
      void resumeSavedWorkspace();
      return;
    } catch (error) {
      log(`[NpcServer] Attempt ${attempt}/${MAX_ATTEMPTS} failed: ${error}`);
      if (!isCurrent()) return;
      if (isFatalDisconnect(String(error))) {
        sendToMainWindow('nc-status', {
          status: 'failed',
          message: `NC: ${String(error)}`,
          isFatal: true,
        });
        return;
      }
      if (attempt < MAX_ATTEMPTS) await delay(FIRST_RETRY_DELAY_MS * 2 ** (attempt - 1));
    }
  }

  if (isCurrent()) {
    sendToMainWindow('nc-status', {
      status: 'failed',
      message: 'NPC-Server unavailable (no script editing)',
    });
  }
}

async function resolveAddress(request: NpcServerRequest): Promise<ServerAddress> {
  const announced = await Promise.race([
    request.npcServerAddress,
    // Asks the server for it, which some servers need before they announce anything.
    session.current?.rc.getNCServerLocation(),
  ]);
  if (announced) return announced;

  const late = await Promise.race([request.npcServerAddress, delay(ADDRESS_WAIT_MS)]);
  if (late) return late;

  const { host, port } = request.server.address;
  log(`[NpcServer] No address announced; trying ${host}:${port + 1}`);
  return { host, port: port + 1 };
}

async function login(
  address: ServerAddress,
  credential: Credential,
  attempt: number,
): Promise<NCClient> {
  log(`[NpcServer] Connecting to ${address.host}:${address.port}`);
  const endSpan = perfSpan('nc.connect+login', `attempt ${attempt}`);
  const nc = new NCClient(address);
  nc.on('message', (message: string) => relayChat('NC', message));
  nc.on('disconnected', (message: string, isFatal: boolean) => {
    log(`[NpcServer] Disconnected: ${message} (fatal: ${isFatal})`);
    sendToMainWindow('nc-status', { status: 'disconnected', message: `NC: ${message}`, isFatal });
  });
  try {
    await nc.login(credential);
  } catch (error) {
    // Otherwise the client reconnects by itself, next to the retries here.
    nc.disconnect();
    throw error;
  } finally {
    endSpan();
  }
  perfEvent('session.nc-ready', `attempt ${attempt}`);
  return nc;
}
