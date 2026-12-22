import { useEffect, useState } from 'react';
import type { NcStatus } from '../../../shared/ipc-events';
import type { ServerInfo } from '../../../shared/server';
import { invoke, onEvent } from '../../lib/ipc';
import { useStableCallback } from '../../lib/use-stable-callback';
import { ConnectAttempts } from './connect-attempts';

/** Which screen the app is on. */
export type ConnectionPhase =
  | { readonly name: 'login' }
  | { readonly name: 'server-list'; readonly connectingTo: string | null }
  | { readonly name: 'connected' }
  | { readonly name: 'switching'; readonly to: string };

export interface NpcServerStatus {
  readonly status: 'connecting' | 'connected' | 'failed';
  readonly message: string;
}

/**
 * How a session ended: `left` by the user, `lost` to the server or network, or `cancelled` before
 * it began. Unsaved work survives a lost session, so it can be saved after logging in again.
 */
export type SessionEnd = 'left' | 'lost' | 'cancelled';

export interface ConnectionFailure {
  readonly title: string;
  /** The server's or the network's own words. */
  readonly message: string;
}

interface ConnectionOptions {
  readonly account: string;
  readonly password: string;
  readonly nickname: string;
  readonly onSessionEnd: (reason: SessionEnd) => void;
}

const LOGIN_WINDOW = { width: 1000, height: 800, resizable: false };
/** Used for a server whose window layout has not been saved yet. */
const DEFAULT_WORKSPACE_WINDOW = { defaultWidth: 1200, defaultHeight: 800 };
const NPC_SERVER_PENDING: NpcServerStatus = { status: 'connecting', message: '' };

function toNpcServerStatus({ status, message, isFatal }: NcStatus): NpcServerStatus {
  if (status !== 'disconnected') return { status, message };
  return { status: 'failed', message: isFatal ? `${message} (will not retry)` : message };
}

/** The server connection as the interface sees it: login, servers, switching and drops. */
export function useConnection({ account, password, nickname, onSessionEnd }: ConnectionOptions) {
  const [phase, setPhase] = useState<ConnectionPhase>({ name: 'login' });
  const [servers, setServers] = useState<ServerInfo[]>([]);
  const [serverName, setServerName] = useState<string | null>(null);
  const [npcServer, setNpcServer] = useState(NPC_SERVER_PENDING);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [playerCount, setPlayerCount] = useState<number | null>(null);
  /** Why the last login or session failed, until the user has read it. */
  const [failure, setFailure] = useState<ConnectionFailure | null>(null);
  const [attempts] = useState(() => new ConnectAttempts(() => invoke('disconnect')));

  const endSession = useStableCallback((reason: SessionEnd) => {
    attempts.cancel();
    setPingMs(null);
    setPlayerCount(null);
    setNpcServer(NPC_SERVER_PENDING);
    onSessionEnd(reason);
  });

  const handleDrop = useStableCallback((message: string) => {
    endSession('lost');
    setFailure({ title: 'Disconnected', message });
    setPhase(
      phase.name === 'connected' || phase.name === 'login'
        ? { name: 'login' }
        : { name: 'server-list', connectingTo: null },
    );
  });

  // Subscribed for the whole session: status events arrive before `connect` resolves.
  useEffect(() => {
    const unsubscribers = [
      onEvent('nc-status', (status) => setNpcServer(toNpcServerStatus(status))),
      onEvent('rc-ping', ({ ping }) => setPingMs(ping)),
      onEvent('player-count-changed', setPlayerCount),
      onEvent('rc-disconnected', ({ message }) => handleDrop(message)),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [handleDrop]);

  /** Fetch the server list. Resolves to an error message, or null when it worked. */
  const loadServers = useStableCallback(async (): Promise<string | null> => {
    const result = await invoke('list-servers', { account, password });
    if (!result.success) return result.error;
    setServers(result.servers);
    return null;
  });

  /** Log in to a server from the server list or the switcher; both fall back to the list. */
  const openSession = async (server: ServerInfo): Promise<void> => {
    setServerName(server.name);
    const result = await attempts.run(async () => {
      const outcome = await invoke('connect', {
        server,
        account,
        password,
        nickname: nickname || undefined,
      });
      if (outcome.success) {
        await invoke('window-restore-state', {
          serverName: server.name,
          ...DEFAULT_WORKSPACE_WINDOW,
        });
      }
      return outcome;
    });
    if (!result) return;
    if (!result.success) {
      setFailure({ title: `Could not connect to ${server.name}`, message: result.error });
      setPhase({ name: 'server-list', connectingTo: null });
      return;
    }
    void invoke('update-tray-tooltip', { serverName: server.name });
    setPhase({ name: 'connected' });
  };

  const closeSession = async (): Promise<void> => {
    await invoke('window-clear-state-tracking');
    await invoke('disconnect');
    void invoke('update-tray-tooltip', {});
  };

  return {
    phase,
    servers,
    serverName,
    npcServer,
    pingMs,
    playerCount: playerCount ?? servers.find(({ name }) => name === serverName)?.playercount ?? 0,
    setPlayerCount,
    failure,
    dismissFailure: useStableCallback(() => setFailure(null)),
    loadServers,

    logIn: useStableCallback(async (): Promise<string | null> => {
      const error = await loadServers();
      if (error === null) setPhase({ name: 'server-list', connectingTo: null });
      return error;
    }),

    backToLogin: useStableCallback(() => {
      setPhase({ name: 'login' });
      setServers([]);
    }),

    connect: useStableCallback(async (server: ServerInfo): Promise<void> => {
      setPhase({ name: 'server-list', connectingTo: server.name });
      await openSession(server);
    }),

    cancelConnect: useStableCallback(async (): Promise<void> => {
      endSession('cancelled');
      setPhase({ name: 'server-list', connectingTo: null });
      // RC may already be up with only the NPC-Server missing, so hiding the progress is not enough.
      await invoke('disconnect');
    }),

    disconnect: useStableCallback(async (): Promise<void> => {
      await closeSession();
      await invoke('window-set-size', LOGIN_WINDOW);
      endSession('left');
      setPhase({ name: 'login' });
      setServers([]);
      setServerName(null);
    }),

    /** Leave for another server without passing through the login screen. */
    switchTo: useStableCallback(async (server: ServerInfo): Promise<void> => {
      setPhase({ name: 'switching', to: server.name });
      await closeSession();
      endSession('left');
      await openSession(server);
    }),
  };
}
