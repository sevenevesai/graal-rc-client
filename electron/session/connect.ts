import type { ServerInfo } from '../../shared/server';
import { perfEvent } from '../../shared/perf/metrics';
import { destroyPopups, sendToMainWindow } from '../app/windows';
import { clearChatHistory } from '../integrations/chat-history';
import { openPmHistory } from '../integrations/pm-history';
import { log } from '../logger';
import { RCClient } from '../protocol/client/rc-client';
import { Credential } from '../protocol/connection/credential';
import { fileIndex } from '../services/file-index';
import { connectNpcServer } from './npc-server';
import { relayRcEvents } from './rc-events';
import { rootFolders } from './server-folders';
import { session } from './state';
import { disposeWorkspace, workspace } from './workspace';

const MAX_LOGIN_ATTEMPTS = 2;
const RETRY_DELAY_MS = 500;
const LOGIN_TIMEOUT_MS = 4000;
const DISCONNECT_WAIT_MS = 5000;

let connectionCounter = 0;
let pendingDisconnect: Promise<void> | null = null;

export interface ConnectRequest {
  readonly server: ServerInfo;
  readonly account: string;
  readonly password: string;
  readonly nickname?: string;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** The server refused the login itself, so a retry would get the same answer. */
function isLoginRefusal(message: string): boolean {
  return ['IP', 'password', 'account'].some((word) => message.includes(word));
}

/**
 * Log in to a server's RC. Resolves once RC is ready; the NPC-Server connection continues in the
 * background and reports through `nc-status` events.
 */
export async function connect(request: ConnectRequest): Promise<void> {
  const { server, account } = request;
  perfEvent('session.connect', server.name);
  log(`[Session] Connecting to ${server.name} (${server.address.host}:${server.address.port})`);

  // Events from a connection that is still closing must not reach the new one.
  if (pendingDisconnect) await Promise.race([pendingDisconnect, delay(DISCONNECT_WAIT_MS)]);
  await disconnect();

  let lastError = new Error('Connection failed');
  for (let attempt = 1; attempt <= MAX_LOGIN_ATTEMPTS; attempt++) {
    if (attempt > 1) await delay(RETRY_DELAY_MS);
    try {
      await openSession(request);
      perfEvent('session.rc-ready', server.name);
      return;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      log(`[Session] RC attempt ${attempt} for ${account} failed: ${lastError.message}`);
      if (isLoginRefusal(lastError.message)) break;
    }
  }
  await disconnect();
  throw lastError;
}

async function openSession({ server, account, password, nickname }: ConnectRequest): Promise<void> {
  const connectionId = ++connectionCounter;
  openPmHistory(account);
  const credential = new Credential(account, password);
  const rc = new RCClient(server.address);
  try {
    // Listen before login: the server may announce the NPC-Server address during it.
    const npcServerAddress = relayRcEvents(rc, connectionId, server.name);
    await withTimeout(rc.login(credential), LOGIN_TIMEOUT_MS, 'RC connection timed out');
    // Without an explicit nickname the server shows the account with an "- away" suffix.
    rc.setNickname(nickname || account);

    session.current = { server, rc, nc: null, connectionId, account };
    await fileIndex.initialize(server.address.host, server.address.port);
    prefetchServerFolders(rc, connectionId);

    sendToMainWindow('nc-status', {
      status: 'connecting',
      message: 'Connecting to NPC-Server...',
    });
    void connectNpcServer({ server, credential, npcServerAddress, connectionId });
  } catch (error) {
    rc.disconnect();
    throw error;
  }
}

function prefetchServerFolders(rc: RCClient, connectionId: number): void {
  rc.requestFolderRights().then(
    (rights) => {
      if (session.current?.connectionId === connectionId) {
        workspace.serverFolders = rootFolders(rights);
      }
    },
    (error: unknown) => log(`[Session] Could not prefetch server folders: ${error}`),
  );
}

/** End the active connection and everything bound to it. Safe to call when there is none. */
export function disconnect(): Promise<void> {
  if (pendingDisconnect) return pendingDisconnect;
  if (!session.current) return Promise.resolve();
  pendingDisconnect = closeSession().finally(() => {
    pendingDisconnect = null;
  });
  return pendingDisconnect;
}

async function closeSession(): Promise<void> {
  const connection = session.current;
  if (!connection) return;
  // Cleared first, so the sockets' own disconnect events are recognised as stale.
  session.current = null;
  log(`[Session] Disconnecting from ${connection.server.name}`);

  try {
    await fileIndex.saveToDisk();
  } catch (error) {
    log(`[Session] Could not save the file index: ${error}`);
  }
  fileIndex.clear();
  clearChatHistory();
  destroyPopups();

  try {
    await disposeWorkspace();
  } finally {
    connection.nc?.disconnect();
    connection.rc.disconnect();
    perfEvent('session.disconnect');
  }
}
