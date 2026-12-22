import { Notification } from 'electron';
import { focusMainWindow, sendToMainWindow, windows } from '../app/windows';
import { savePlayerPropsCapture } from '../diagnostics/player-props-capture';
import { saveServerFlagsCapture } from '../diagnostics/server-flags-capture';
import { addChatMessage } from '../integrations/chat-history';
import { addPmMessage } from '../integrations/pm-history';
import { log } from '../logger';
import type { RCClient } from '../protocol/client/rc-client';
import type { ServerAddress } from '../protocol/connection/server-address';
import { preferences } from './preferences';
import { session } from './state';
import { fireHook } from './workspace';

const RC_CHAT = 'RC Chat';
const NOTIFICATION_MAX_CHARS = 140;

/** Show a line in the RC chat channel and keep it for MCP clients. */
export function relayChat(source: string, message: string, channel = RC_CHAT): void {
  sendToMainWindow('rc-chat', { source, message, channel });
  addChatMessage(source, message, channel);
}

/**
 * Forward everything an RC client reports to the renderer, automation hooks and local APIs.
 * Returns the NPC-Server address, which the server announces at some point after login.
 */
export function relayRcEvents(
  rc: RCClient,
  connectionId: number,
  serverName: string,
): Promise<ServerAddress> {
  relayChatEvents(rc);
  relayPlayerEvents(rc);
  relayCaptures(rc, serverName);

  rc.on('ping', (ms: number) => sendToMainWindow('rc-ping', { ping: ms }));
  rc.on('disconnected', (message: string) => {
    // A late event from a replaced connection must not take the new one down.
    if (session.current?.connectionId !== connectionId) {
      log(`[Session] Ignoring disconnect of an old connection: ${message}`);
      return;
    }
    log(`[Session] RC disconnected: ${message}`);
    // Scripts depend on RC, and an orphaned NC client would keep reconnecting by itself.
    session.current.nc?.disconnect();
    session.current = null;
    sendToMainWindow('rc-disconnected', { message });
  });

  return new Promise((resolve) => {
    rc.on('nc-address', (host: string, port: number) => resolve({ host, port }));
  });
}

function relayChatEvents(rc: RCClient): void {
  rc.on('chat', (message: string) => {
    failRefusedScriptRequest(message);
    relayChat('RC', message);
    fireHook('onChatReceived', { GRAAL_CHAT_MESSAGE: message, GRAAL_CHAT_CHANNEL: RC_CHAT });
  });
  rc.on('channel-join', (channel: string) => sendToMainWindow('rc-channel-join', { channel }));
  rc.on('channel-message', (channel: string, source: string, message: string) =>
    relayChat(source, message, channel),
  );
  rc.on('private-message', (playerId: number, account: string, nickname: string, text: string) =>
    receivePrivateMessage(rc, { playerId, account, nickname, text }),
  );
}

/** The server refuses script reads only with a chat line; without this the request times out. */
function failRefusedScriptRequest(message: string): void {
  const match = /^No read rights for (WEAPONS|CLASSES|NPCS)\/(.+)$/.exec(message);
  if (match) session.current?.nc?.rejectScriptRequest(match[1], match[2]);
}

function relayPlayerEvents(rc: RCClient): void {
  const relay = (hook: 'onPlayerJoined' | 'onPlayerLeft') => {
    return (account: string, nickname: string, level: string) => {
      sendToMainWindow('player-count-changed', rc.getPlayers().length);
      fireHook(hook, {
        GRAAL_PLAYER_ACCOUNT: account,
        GRAAL_PLAYER_NICKNAME: nickname,
        GRAAL_PLAYER_LEVEL: level,
      });
    };
  };
  rc.on('player-joined', relay('onPlayerJoined'));
  rc.on('player-left', relay('onPlayerLeft'));
}

/** Raw packet captures, emitted only while the user has capturing switched on in Settings. */
function relayCaptures(rc: RCClient, serverName: string): void {
  rc.on('raw-player-props', ({ account, raw, parsed, parseError }) => {
    void savePlayerPropsCapture(serverName, account, raw, parsed, parseError);
  });
  rc.on('raw-server-flags', ({ raw, parsedText, parsedFlagCount, parseError }) => {
    void saveServerFlagsCapture(serverName, raw, parsedText, parsedFlagCount, parseError);
  });
}

interface PrivateMessage {
  readonly playerId: number;
  readonly account: string;
  readonly nickname: string;
  readonly text: string;
}

function receivePrivateMessage(rc: RCClient, message: PrivateMessage): void {
  const { playerId, account, nickname, text } = message;
  if (isUnwantedMassPm(rc, text)) return;

  sendToMainWindow('rc-private-message', {
    playerId,
    playerAccount: account,
    playerNickname: nickname,
    message: text,
  });
  notify(message);
  addPmMessage({ direction: 'in', playerId, account, nickname, message: text });
  // ChatPanel turns this into a link. Pipes, because account names can contain colons.
  relayChat('RC', `[PM_LINK|${account}|${nickname}|${playerId}] has sent you a PM`);
  fireHook('onPrivateMessage', {
    GRAAL_PM_FROM: account,
    GRAAL_PM_NICKNAME: nickname,
    GRAAL_PM_MESSAGE: text,
  });
}

function isUnwantedMassPm(rc: RCClient, text: string): boolean {
  if (preferences.massPmHandling === 'allow') return false;
  if (!text.toLowerCase().startsWith('mass message:')) return false;
  if (preferences.massPmHandling === 'ignore-all') return true;
  // Only a running game client puts the account on a level.
  const level = session.current && rc.findPlayer(session.current.account)?.getLevel();
  return Boolean(level) && level !== 'unknown';
}

function notify({ account, nickname, text }: PrivateMessage): void {
  if (!preferences.pmNotifications || !Notification.isSupported()) return;
  if (!windows.main || windows.main.isFocused()) return;
  const body =
    text.length > NOTIFICATION_MAX_CHARS ? `${text.slice(0, NOTIFICATION_MAX_CHARS - 3)}...` : text;
  const notification = new Notification({ title: nickname || account, body });
  notification.on('click', focusMainWindow);
  notification.show();
  windows.main.flashFrame(true);
}
