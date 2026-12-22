import type { EventEmitter } from 'node:events';
import { log } from '../../logger';
import { ServerPacketType } from '../packets/server-packet-type';
import { PacketReader } from '../util/packet-reader';
import type { AccountRequests } from './account-requests';
import type { FileBrowser } from './file-browser';
import { parseIrcEvent } from './irc-text';
import { parseNcAnnouncement, parseNcLocation } from './nc-address';
import type { PacketHandlers } from './packet-dispatcher';
import type { PingMonitor } from './ping-monitor';
import { parsePlayerProps } from './player-props';
import type { PlayerRoster } from './players';
import type { RcClientEvents } from './rc-events';
import { parseServerFlags } from './server-flags';
import type { ServerSettings } from './server-settings';

export interface RcCaptures {
  playerProps: boolean;
  serverFlags: boolean;
}

/** The parts of `RCClient` that packets act on. */
export interface RcPacketContext {
  readonly events: EventEmitter<RcClientEvents>;
  readonly serverHost: string;
  readonly players: PlayerRoster;
  readonly files: FileBrowser;
  readonly accounts: AccountRequests;
  readonly settings: ServerSettings;
  readonly ping: PingMonitor;
  readonly captures: RcCaptures;
  confirmLogin(): void;
  handleDisconnectMessage(reason: string): void;
}

const text = (payload: Buffer): string => payload.toString('latin1');

export function rcPacketHandlers(context: RcPacketContext): PacketHandlers {
  const { events, players, files, accounts, settings } = context;
  const confirmLogin = () => context.confirmLogin();

  return {
    // Which of these a server sends first after a login differs, and any of them means success.
    [ServerPacketType.SLOGINDATA]: confirmLogin,
    [ServerPacketType.UNLIMITEDSIG]: confirmLogin,
    [ServerPacketType.SPLAYERPROPS]: confirmLogin,
    [ServerPacketType.SLISTERCONNECT]: confirmLogin,
    [ServerPacketType.DISMESSAGE]: (payload) => context.handleDisconnectMessage(text(payload)),

    [ServerPacketType.DRCLOG]: (payload) => receiveChat(context, text(payload)),
    [ServerPacketType.SRECEIVETEXT]: (payload) => receiveText(events, text(payload)),
    [ServerPacketType.SPRIVMESSAGE]: (payload) => receivePrivateMessage(context, payload),
    [ServerPacketType.SREQUESTANSWER]: (payload) => {
      // The answer starts with an Int16 that names the question.
      const location = parseNcLocation(text(payload.subarray(2)), context.serverHost);
      if (location) events.emit('nc-address', location.host, location.port);
    },

    [ServerPacketType.SADDPLAYER]: (payload) => {
      const player = players.add(payload);
      events.emit('player-joined', player.getAccount(), player.getNickname(), player.getLevel());
    },
    [ServerPacketType.SDELPLAYER]: (payload) => {
      const player = players.remove(new PacketReader(payload).readInt16());
      if (!player) return;
      events.emit('player-left', player.getAccount(), player.getNickname(), player.getLevel());
    },
    [ServerPacketType.OTHERPLPROPS]: (payload) => players.update(payload),

    [ServerPacketType.SFOLDERLIST]: (payload) => files.receiveFolders(payload),
    [ServerPacketType.SFOLDER]: (payload) => files.receiveListing(payload),
    [ServerPacketType.SFOLDERLOG]: (payload) => files.failRefusedFileRequest(text(payload)),
    [ServerPacketType.SRAWIMAGE]: (payload) => files.downloads.receiveFile(payload),
    [ServerPacketType.IMGFAILED]: (payload) => files.downloads.refuseFile(text(payload).trim()),
    [ServerPacketType.SBIGFILESTART]: (payload) => files.downloads.startLargeFile(text(payload)),
    [ServerPacketType.SBIGFILEEND]: (payload) => files.downloads.endLargeFile(text(payload)),

    [ServerPacketType.SOPTIONS]: (payload) => {
      context.ping.onReply();
      settings.receive('options', text(payload));
    },
    [ServerPacketType.SFOLDERCONF]: (payload) => settings.receive('folderConfig', text(payload)),
    [ServerPacketType.SSERVERFLAGS]: (payload) => receiveServerFlags(context, payload),

    [ServerPacketType.SLOCALRIGHTS]: (payload) => accounts.receiveRights(payload),
    [ServerPacketType.SCOMMENTS]: (payload) => accounts.receiveComments(payload),
    [ServerPacketType.DACCPLPROPS]: (payload, packet) =>
      receivePlayerProps(context, payload, packet),
  };
}

function receiveChat({ events, serverHost }: RcPacketContext, line: string): void {
  const announcement = parseNcAnnouncement(line, serverHost);
  if (announcement) {
    events.emit('nc-address', announcement.host, announcement.port, announcement.token);
  } else {
    events.emit('chat', line);
  }
}

function receiveText(events: EventEmitter<RcClientEvents>, line: string): void {
  const event = parseIrcEvent(line);
  if (event?.type === 'join') events.emit('channel-join', event.channel);
  if (event?.type === 'message') {
    events.emit('channel-message', event.channel, event.source, event.message);
  }
}

function receivePrivateMessage({ events, players }: RcPacketContext, payload: Buffer): void {
  const reader = new PacketReader(payload);
  const playerId = reader.readInt16();
  // The text starts with an empty line.
  const message = reader.readCommaText().replace(/^[\r\n]+/, '');
  const player = players.findById(playerId);
  const account = player?.getAccount() || `player_${playerId}`;
  events.emit('private-message', playerId, account, player?.getNickname() || account, message);
}

function receiveServerFlags(
  { events, settings, captures }: RcPacketContext,
  payload: Buffer,
): void {
  const { value: flags, error } = tryParse(() => parseServerFlags(payload));
  const flagsText = flags?.join('\n') ?? '';
  if (captures.serverFlags) {
    events.emit('raw-server-flags', {
      raw: Buffer.from(payload),
      parsedText: flagsText,
      parsedFlagCount: flags?.length ?? 0,
      parseError: error,
    });
  }
  if (flags) settings.receive('flags', flagsText);
}

function receivePlayerProps(
  { events, accounts, captures }: RcPacketContext,
  payload: Buffer,
  packet: Buffer,
): void {
  const { value: props, error } = tryParse(() => parsePlayerProps(payload));
  const request = props && accounts.propsRequestFor(props.account);
  if (captures.playerProps) {
    const account = props ? request?.key || props.account.toLowerCase() : 'parse-error';
    events.emit('raw-player-props', {
      account: account || 'unknown',
      raw: Buffer.from(packet),
      parsed: props,
      parseError: error,
    });
  }
  if (props) request?.resolve(props);
}

type Parsed<T> = { value: T; error: null } | { value: null; error: string };

/** Keeps a parser error from hiding the packet that caused it from the capture. */
function tryParse<T>(parse: () => T): Parsed<T> {
  try {
    return { value: parse(), error: null };
  } catch (error) {
    log(`[RC] Could not parse a packet: ${error}`);
    return { value: null, error: String(error) };
  }
}
