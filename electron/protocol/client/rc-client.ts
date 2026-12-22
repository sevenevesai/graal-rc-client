import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { catchError, EMPTY, map, type Subscription } from 'rxjs';
import { log } from '../../logger';
import { Codec } from '../codec/codec';
import { Format } from '../codec/format';
import type { Credential } from '../connection/credential';
import { FrameDecoder } from '../connection/frame-decoder';
import { splitGamePackets } from '../connection/game-packets';
import { ObservableConnection } from '../connection/observable-connection';
import type { ServerAddress } from '../connection/server-address';
import { PlayerProperty } from '../packets/player-property';
import { RemoteControlPacket } from '../packets/remote-control-packet';
import {
  cleanDisconnectReason,
  describeDisconnectArtifact,
  type FramingDiagnostics,
  isPlausibleDisconnectReason,
} from '../util/disconnect-reason';
import { buildPacket, type WritePayload } from '../util/packet-writer';
import { AccountRequests } from './account-requests';
import { FileBrowser } from './file-browser';
import type { DirectoryListing } from './folder-listing';
import type { FolderRightRule } from './folder-rights';
import { formatIrcMessage } from './irc-text';
import { createPacketDispatcher, type PacketHandlers } from './packet-dispatcher';
import type { PacketSender } from './packet-sender';
import { PingMonitor } from './ping-monitor';
import { type PlayerProps, writePlayerProps } from './player-props';
import { type PlayerRights, writePlayerRights } from './player-rights';
import { type Player, PlayerRoster } from './players';
import type { RcClientEvents } from './rc-events';
import { buildRcLogin, findIpRefusal } from './rc-login';
import { type RcCaptures, rcPacketHandlers } from './rc-packet-handlers';
import { ServerSettings } from './server-settings';

export type { DirectoryListing, FileEntry } from './folder-listing';
export type { PlayerProps } from './player-props';

const NO_PACKETS = Buffer.alloc(0);
/** When this many frames in a row fail, the scrambler has lost step and will not recover. */
const MAX_DECIPHER_ERRORS = 3;
const NPC_SERVER_ACCOUNT = '(npcserver)';
/** The player list, which holds the NPC-Server, arrives shortly after the login. */
const PLAYER_LIST_DELAY_MS = 1000;
const NC_LOCATION_TIMEOUT_MS = 5000;
const MAX_REPORTED_DOWNLOADS = 10;

/**
 * Remote Control connection to one game server: chat, players, files and server settings.
 *
 * Methods that send something need a finished login. Without one they throw, or reject when they
 * return a promise.
 */
export class RCClient extends EventEmitter<RcClientEvents> {
  private connection?: ObservableConnection;
  private codec?: Codec;
  private subscription?: Subscription;
  private isLoggedIn = false;
  private failedFrames = 0;
  private ownNickname = '';

  private readonly sender: PacketSender = {
    send: (id, writePayload) => this.send(id, writePayload),
    sendBytes: (packets) => this.sendBytes(packets),
  };
  private readonly players = new PlayerRoster();
  private readonly files = new FileBrowser(this.sender);
  private readonly accounts = new AccountRequests(this.sender);
  private readonly settings = new ServerSettings(this.sender);
  private readonly captures: RcCaptures = { playerProps: false, serverFlags: false };
  private readonly ping = new PingMonitor(
    () => {
      if (this.isLoggedIn) this.send(RemoteControlPacket.GETSOPTIONS);
    },
    (roundTripMs) => this.emit('ping', roundTripMs),
  );

  constructor(private readonly serverAddress: ServerAddress) {
    super();
  }

  /** Rejects when the server refuses the account. Stays pending when it does not answer at all. */
  async login(credential: Credential): Promise<void> {
    const connection = await ObservableConnection.connect(this.serverAddress, 'rc');
    const seed = Math.floor(Math.random() * 256);
    const codec = new Codec(seed);
    const decoder = new FrameDecoder('rc', codec, Format.DYNAMIC);
    this.connection = connection;
    this.codec = codec;

    const loggedIn = new Promise<void>((resolve, reject) => {
      this.once('loggedIn', resolve);
      this.once('authError', (message) => reject(new Error(message)));
    });

    this.subscription = connection.inbound$
      .pipe(
        map((frame) => this.decode(decoder, frame)),
        // The connection has logged the error. From here on it counts as a closed connection.
        catchError(() => EMPTY),
        splitGamePackets('rc'),
      )
      .subscribe({
        next: createPacketDispatcher('rc', this.packetHandlers(decoder)),
        complete: () => this.handleConnectionClosed(),
      });

    connection.send(codec.cipher(Format.ZLIB, buildRcLogin(seed, credential)));
    await loggedIn;
    this.ping.start();
  }

  isConnected(): boolean {
    return this.isLoggedIn;
  }

  disconnect(): void {
    this.ping.stop();
    this.subscription?.unsubscribe();
    this.connection?.close();
    this.isLoggedIn = false;
    this.subscription = undefined;
    this.connection = undefined;
    this.codec = undefined;
    this.players.clear();
    this.files.reset();
  }

  async sendMessage(message: string): Promise<void> {
    this.send(RemoteControlPacket.DRCCHAT, (packet) => packet.writeString(message));
  }

  async sendIrcMessage(channel: string, message: string): Promise<void> {
    this.send(RemoteControlPacket.SETTEXT, (packet) =>
      packet.writeString(formatIrcMessage(this.ownNickname, channel, message)),
    );
  }

  setNickname(nickname: string): void {
    this.send(RemoteControlPacket.PLAYERPROPS, (packet) => {
      packet.writeInt8(PlayerProperty.NICKNAME);
      packet.writeLength8String(nickname);
    });
    this.ownNickname = nickname;
  }

  getPlayers(): readonly Player[] {
    return this.players.all();
  }

  findPlayer(account: string): Player | undefined {
    return this.players.findByAccount(account);
  }

  kickPlayer(playerId: number): void {
    this.send(RemoteControlPacket.DISPLAYER, (packet) => packet.writeInt16(playerId));
  }

  warpPlayer(playerId: number, level: string, x: number, y: number): void {
    this.send(RemoteControlPacket.WARPPLAYER, (packet) => {
      packet.writeInt16(playerId);
      packet.writeString(`${level},${x},${y}`);
    });
  }

  /** Shown to everyone on the server. */
  adminMessage(message: string): void {
    this.send(RemoteControlPacket.ADMINMSG, (packet) => packet.writeString(message));
  }

  privateAdminMessage(playerId: number, message: string): void {
    this.send(RemoteControlPacket.PRIVADMINMSG, (packet) => {
      packet.writeInt16(playerId);
      packet.writeString(message);
    });
  }

  sendPrivateMessage(playerId: number, message: string): void {
    this.send(RemoteControlPacket.PRIVMESSAGE, (packet) => {
      packet.writeInt16(1); // Number of recipients.
      packet.writeInt16(playerId);
      packet.writeCommaText(message);
    });
  }

  /** CommaText with one `key=value` per entry. */
  getServerOptions(): Promise<string> {
    return this.settings.request('options');
  }

  async setServerOptions(options: string): Promise<void> {
    this.send(RemoteControlPacket.SETSOPTIONS, (packet) => packet.writeString(options));
  }

  /** CommaText with one `type pattern` per entry. */
  getFolderConfig(): Promise<string> {
    return this.settings.request('folderConfig');
  }

  async setFolderConfig(config: string): Promise<void> {
    this.send(RemoteControlPacket.SETFOLDERCONF, (packet) => packet.writeString(config));
  }

  /** One `name=value` per line. */
  getServerFlags(): Promise<string> {
    return this.settings.request('flags');
  }

  /** Replaces all flags. */
  async setServerFlags(flags: readonly string[]): Promise<void> {
    this.send(RemoteControlPacket.SETSFLAGS, (packet) => {
      packet.writeInt16(flags.length);
      for (const flag of flags) packet.writeLength8String(flag);
    });
  }

  /** While enabled, server flags packets are also emitted as `raw-server-flags`. */
  setServerFlagsCapture(enabled: boolean): void {
    this.captures.serverFlags = enabled;
  }

  /** Works for offline accounts too. */
  getPlayerProps(account: string): Promise<PlayerProps> {
    return this.accounts.requestProps(account);
  }

  /** See `writePlayerProps` for what happens to properties that are left out. */
  async setPlayerProps(account: string, props: Partial<PlayerProps>): Promise<void> {
    this.send(RemoteControlPacket.DSETACCPLPROPS, (packet) =>
      writePlayerProps(packet, account, props),
    );
  }

  /** While enabled, player properties packets are also emitted as `raw-player-props`. */
  setPlayerPropsCapture(enabled: boolean): void {
    this.captures.playerProps = enabled;
  }

  getPlayerRights(account: string): Promise<PlayerRights> {
    return this.accounts.requestRights(account);
  }

  async setPlayerRights(
    account: string,
    rights: number,
    ipRange: string,
    folderAccess = '',
  ): Promise<void> {
    this.send(RemoteControlPacket.SETLOCALRIGHTS, (packet) =>
      writePlayerRights(packet, { account, rights, ipRange, folderAccess }),
    );
  }

  /** Staff comments, kept under an account name or any other name staff chose. */
  getComments(name: string): Promise<string> {
    return this.accounts.requestComments(name);
  }

  async setComments(name: string, comments: string): Promise<void> {
    this.send(RemoteControlPacket.SETCOMMENTS, (packet) => {
      packet.writeLength8String(name);
      packet.writeString(comments);
    });
  }

  /**
   * The account's own folder rules, read once per connection. Null means "unknown", when the server
   * does not answer or the text does not parse. Callers must not take that for "no access".
   */
  getAccountFolderRightRules(account: string): Promise<FolderRightRule[] | null> {
    return this.accounts.getFolderRules(account);
  }

  /** Makes the next `getAccountFolderRightRules` ask the server again, after rights were edited. */
  forgetAccountFolderRightRules(): void {
    this.accounts.forgetFolderRules();
  }

  /** Asks for the folders the account has rights to. The file browser needs them for subfolders. */
  requestFolderRights(): Promise<string[]> {
    return this.files.requestFolders();
  }

  getFolderRights(): string[] {
    return this.files.folders;
  }

  /** The folder that downloads resolve against, with a slash at the end. Empty for the root. */
  getCurrentDirectory(): string {
    return this.files.currentDirectory;
  }

  /** Also makes the folder the current directory. */
  listDirectory(path = '', timeoutMs?: number): Promise<DirectoryListing> {
    return this.files.list(path, timeoutMs);
  }

  /** The file must be in the current directory: list its folder first. */
  downloadFile(path: string, timeoutMs?: number): Promise<Buffer> {
    return this.files.download(path, timeoutMs);
  }

  uploadFile(path: string, content: Buffer): Promise<void> {
    return this.files.uploads.upload(path, content);
  }

  async deleteFile(path: string): Promise<void> {
    this.files.delete(path);
  }

  async renameFile(oldPath: string, newPath: string): Promise<void> {
    this.files.rename(oldPath, newPath);
  }

  moveFile(oldPath: string, newPath: string): Promise<void> {
    return this.files.move(oldPath, newPath);
  }

  hasLargeFileInProgress(): boolean {
    return this.files.downloads.isReceivingLargeFile;
  }

  hasLargeUploadInProgress(): boolean {
    return this.files.uploads.isSendingLargeFile;
  }

  getPendingDownloadCount(): number {
    return this.files.downloads.pendingPaths().length;
  }

  /** The longest-waiting downloads, for progress reports. */
  getPendingDownloadPaths(): string[] {
    return this.files.downloads.pendingPaths().slice(0, MAX_REPORTED_DOWNLOADS);
  }

  /** Asks the NPC-Server's own player entry for its address. Undefined when there is no answer. */
  async getNCServerLocation(): Promise<ServerAddress | undefined> {
    this.requireLogin();
    await delay(PLAYER_LIST_DELAY_MS);
    const npcServer = this.findPlayer(NPC_SERVER_ACCOUNT);

    return new Promise((resolve) => {
      const onAddress = (host: string, port: number) => {
        clearTimeout(timer);
        resolve({ host, port });
      };
      const timer = setTimeout(() => {
        this.off('nc-address', onAddress);
        resolve(undefined);
      }, NC_LOCATION_TIMEOUT_MS);
      this.once('nc-address', onAddress);

      if (!npcServer) return;
      this.send(RemoteControlPacket.REQUESTINFO, (packet) => {
        packet.writeInt16(npcServer.getId());
        packet.writeString('location');
      });
    });
  }

  private send(id: number, writePayload?: WritePayload): void {
    this.sendBytes(buildPacket(id, writePayload));
  }

  private sendBytes(packets: Buffer): void {
    const { connection, codec } = this.requireLogin();
    connection.send(codec.cipher(Format.DYNAMIC, packets));
  }

  private requireLogin(): { connection: ObservableConnection; codec: Codec } {
    const { connection, codec, isLoggedIn } = this;
    if (!connection || !codec || !isLoggedIn) throw new Error('Not logged in to server');
    return { connection, codec };
  }

  private packetHandlers(decoder: FrameDecoder): PacketHandlers {
    return rcPacketHandlers({
      events: this,
      serverHost: this.serverAddress.host,
      players: this.players,
      files: this.files,
      accounts: this.accounts,
      settings: this.settings,
      ping: this.ping,
      captures: this.captures,
      confirmLogin: () => this.confirmLogin(),
      handleDisconnectMessage: (reason) =>
        this.handleDisconnectMessage(reason, decoder.diagnostics),
    });
  }

  /** Skips frames that do not decode, and gives up on the connection after a few in a row. */
  private decode(decoder: FrameDecoder, frame: Buffer): Buffer {
    let packets: Buffer;
    try {
      packets = decoder.decode(frame);
    } catch (error) {
      this.failedFrames++;
      log(`[RC] Could not decode a frame of ${frame.length} bytes: ${error}`);
      if (this.failedFrames >= MAX_DECIPHER_ERRORS) {
        this.failLogin('Connection failed - packet decryption errors. Please try again.');
      }
      return NO_PACKETS;
    }
    const refusal = this.isLoggedIn ? null : findIpRefusal(packets);
    if (refusal) {
      this.failLogin(refusal);
      return NO_PACKETS;
    }
    this.failedFrames = 0;
    return packets;
  }

  /** Runs when the socket closes, unless `disconnect` closed it. */
  private handleConnectionClosed(): void {
    const wasLoggedIn = this.isLoggedIn;
    this.isLoggedIn = false;
    this.ping.stop();
    if (wasLoggedIn) this.emit('disconnected', 'The connection to the server was lost');
  }

  private confirmLogin(): void {
    if (this.isLoggedIn) return;
    this.isLoggedIn = true;
    this.emit('loggedIn');
  }

  private failLogin(message: string): void {
    log(`[RC] ${message}`);
    this.emit('authError', message);
    this.connection?.close();
  }

  private handleDisconnectMessage(reason: string, framing: FramingDiagnostics): void {
    if (!isPlausibleDisconnectReason(reason)) {
      const diagnostic = describeDisconnectArtifact(reason, framing);
      log(`[RC] Ignored a disconnect packet that is a framing artifact. ${diagnostic}`);
      this.emit(
        'chat',
        '[WARN] Ignored a malformed disconnect packet (connection still up; a folder listing may ' +
          `be incomplete). Diagnostic: ${diagnostic}`,
      );
      return;
    }
    const message = cleanDisconnectReason(reason);
    // The socket closes next, which must not be reported as a second disconnect.
    this.isLoggedIn = false;
    this.emit('disconnected', message);
    this.emit('chat', `[DISCONNECT] ${message}`);
    this.connection?.close();
  }
}
