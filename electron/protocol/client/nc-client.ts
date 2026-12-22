import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { map, type Subscription } from 'rxjs';
import { log } from '../../logger';
import { Codec } from '../codec/codec';
import { Format } from '../codec/format';
import { ClientType } from '../connection/client-type';
import type { Credential } from '../connection/credential';
import { FrameDecoder } from '../connection/frame-decoder';
import { splitGamePackets } from '../connection/game-packets';
import { ObservableConnection } from '../connection/observable-connection';
import type { ServerAddress } from '../connection/server-address';
import { RemoteControlPacket } from '../packets/remote-control-packet';
import {
  describeDisconnectArtifact,
  type FramingDiagnostics,
  isPlausibleDisconnectReason,
} from '../util/disconnect-reason';
import { buildPacket, type WritePayload } from '../util/packet-writer';
import { type NcClientEvents, ncPacketHandlers } from './nc-packet-handlers';
import { createNcRequests } from './nc-requests';
import { type NpcDetails, parseNpcDetails } from './npc-details';
import { formatNpcFlags, type NpcFlags } from './npc-flags';
import { type NPC, NpcRoster } from './npcs';
import { createPacketDispatcher, type PacketHandlers } from './packet-dispatcher';

const CLIENT_VERSION = 'NCL21075';
/** The NPC-Server connection compresses but does not scramble, so the seed has no effect. */
const CODEC_SEED = 0;
const LOGIN_TIMEOUT_MS = 10_000;
/** The NPC-Server closes idle connections. */
const KEEP_ALIVE_INTERVAL_MS = 30_000;
const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAY_STEP_MS = 5000;
const MAX_RECONNECT_DELAY_MS = 60_000;
const DEFAULT_NPC_TYPE = 'OBJECT';

/** Parts of a disconnect message that mean the account was refused. */
const REFUSAL_PHRASES = [
  'admin rights',
  'invalid password',
  'account not found',
  'ip not approved',
  'ip approval',
  'not approved',
  'banned',
  'not authorized',
  'unauthorized',
  'permission denied',
  'access denied',
  'no permission',
  'not allowed',
];

/** Whether a disconnect message means the account was refused, so reconnecting cannot help. */
export function isFatalDisconnect(message: string): boolean {
  const text = message.toLowerCase();
  return REFUSAL_PHRASES.some((phrase) => text.includes(phrase));
}

export interface NpcData extends NpcDetails {
  name: string;
  id: number;
  type: string;
  flags: NpcFlags;
}

/**
 * Connection to a server's NPC-Server, which stores the scripts: weapons, classes and NPCs.
 * Reconnects by itself when the connection drops, until `disconnect` is called.
 *
 * Methods that send something need a finished login. Without one they throw, or reject when they
 * return a promise.
 */
export class NCClient extends EventEmitter<NcClientEvents> {
  private connection?: ObservableConnection;
  private codec?: Codec;
  private subscription?: Subscription;
  private keepAliveTimer?: NodeJS.Timeout;
  private isLoggedIn = false;

  /** Kept for reconnecting. Cleared when that is no longer wanted. */
  private credential?: Credential;
  private isReconnecting = false;

  private readonly requests = createNcRequests();
  private lastDetailsRequest: Promise<string> = Promise.resolve('');
  private readonly npcs = new NpcRoster();
  private readonly classNames = new Set<string>();
  /** The last weapon list, or null when it has to be asked for. */
  private weaponNames: string[] | null = null;

  constructor(private readonly serverAddress: ServerAddress) {
    super();
  }

  /** Rejects when the server refuses the account or does not answer in time. */
  async login(credential: Credential): Promise<void> {
    this.credential = credential;
    const connection = await ObservableConnection.connect(this.serverAddress, 'nc');
    const codec = new Codec(CODEC_SEED);
    const decoder = new FrameDecoder('nc', codec, Format.ZLIB);
    this.connection = connection;
    this.codec = codec;

    const loggedIn = this.waitForLogin();
    this.subscription = connection.inbound$
      .pipe(
        map((frame) => decoder.decode(frame)),
        splitGamePackets('nc'),
      )
      .subscribe({
        next: createPacketDispatcher('nc', this.packetHandlers(decoder)),
        error: (error) => this.handleConnectionLost(error),
        complete: () => this.handleConnectionLost('completed'),
      });

    connection.send(codec.cipher(Format.ZLIB, buildLogin(credential)));
    this.startKeepAlive();
    await loggedIn;
  }

  /** Also stops reconnecting. */
  disconnect(): void {
    this.credential = undefined;
    this.closeConnection();
  }

  /** @param forceRefresh asks the server even when the list is known */
  async getWeaponList(forceRefresh = false): Promise<string[]> {
    this.requireLogin();
    if (this.weaponNames && !forceRefresh) return this.weaponNames;
    this.send(RemoteControlPacket.GETWEAPONLIST);
    return this.requests.weaponList.waitFor('all');
  }

  /** The names received so far. The server sends them one by one after the login. */
  getClassList(): string[] {
    this.requireLogin();
    return [...this.classNames];
  }

  /** The NPCs received so far. The server sends them one by one after the login. */
  getNpcList(): readonly NPC[] {
    this.requireLogin();
    return this.npcs.all();
  }

  async getWeapon(name: string): Promise<{ name: string; image: string; script: string }> {
    this.send(RemoteControlPacket.GETWEAPON, (packet) => packet.writeString(name));
    const [image, script] = await this.requests.weaponScript.waitFor(name);
    return { name, image, script };
  }

  async getClass(name: string): Promise<{ name: string; script: string }> {
    this.send(RemoteControlPacket.GETCLASS, (packet) => packet.writeString(name));
    return { name, script: await this.requests.classScript.waitFor(name) };
  }

  async getNpcScript(name: string): Promise<{ name: string; script: string }> {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.GETSCRIPT, (packet) => packet.writeInt24(id));
    return { name, script: await this.requests.npcScript.waitFor(id) };
  }

  /**
   * Fails the request behind a "No read rights for WEAPONS/name" chat line on RC. That line is the
   * only answer to a script request that is refused.
   */
  rejectScriptRequest(folder: string, name: string): void {
    const error = new Error(`No read rights for ${folder}/${name}`);
    switch (folder.toUpperCase()) {
      case 'WEAPONS':
        this.requests.weaponScript.refuse(name, error);
        break;
      case 'CLASSES':
        this.requests.classScript.refuse(name, error);
        break;
      case 'NPCS': {
        const id = this.npcs.find(name)?.getId();
        if (id === undefined) break;
        // The line does not say which of these was asked for.
        this.requests.npcScript.refuse(id, error);
        this.requests.npcFlags.refuse(id, error);
        this.requests.npcDetails.refuse(id, error);
        break;
      }
    }
  }

  /** Works for existing weapons too. */
  createWeapon(name: string, image: string, script: string): void {
    this.weaponNames = null;
    this.updateWeaponScript(name, image, script);
  }

  updateWeaponScript(name: string, image: string, script: string): void {
    this.send(RemoteControlPacket.UPDATEWEAPON, (packet) => {
      packet.writeLength8String(name);
      packet.writeLength8String(image);
      packet.writeScriptText(script);
    });
  }

  deleteWeapon(name: string): void {
    this.send(RemoteControlPacket.DELETEWEAPON, (packet) => packet.writeString(name));
    this.weaponNames = null;
  }

  /** Creates the class when it does not exist. */
  updateClassScript(name: string, script: string): void {
    this.send(RemoteControlPacket.SETCLASS, (packet) => {
      packet.writeLength8String(name);
      packet.writeCommaText(script);
    });
  }

  deleteClass(name: string): void {
    this.send(RemoteControlPacket.DELETECLASS, (packet) => packet.writeString(name));
    this.classNames.delete(name);
  }

  getNextNpcId(): number {
    return this.npcs.nextId();
  }

  /**
   * Creates a database NPC. Works on this connection only, not over RC.
   *
   * @param id -1 picks the next free one. 10000 is reserved for the Control-NPC.
   */
  createNpc(
    name: string,
    level: string,
    x = 30,
    y = 30,
    id = -1,
    type = DEFAULT_NPC_TYPE,
    scripter = '',
  ): void {
    const npcId = id === -1 ? this.getNextNpcId() : id;
    this.send(RemoteControlPacket.ADDDBNPC, (packet) =>
      packet.writeString([name, npcId, type, scripter, level, x, y].join(',')),
    );
  }

  updateNpcScript(name: string, script: string): void {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.SETSCRIPT, (packet) => {
      packet.writeInt24(id);
      packet.writeCommaText(script);
    });
  }

  deleteNpc(name: string): void {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.DELDBNPC, (packet) => packet.writeInt24(id));
    this.npcs.remove(id);
  }

  resetNpc(name: string): void {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.RESETNPC, (packet) => packet.writeInt24(id));
  }

  async getNpcFlags(name: string): Promise<NpcFlags> {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.GETFLAGS, (packet) => packet.writeInt24(id));
    return this.requests.npcFlags.waitFor(id);
  }

  /** Replaces all flags. */
  setNpcFlags(name: string, flags: NpcFlags): void {
    const id = this.findNpc(name).getId();
    this.send(RemoteControlPacket.SETFLAGS, (packet) => {
      packet.writeInt24(id);
      packet.writeCommaText(formatNpcFlags(flags));
    });
  }

  /**
   * Everything a backup stores about an NPC besides its script. What cannot be read is left out.
   *
   * @param includeFlags NPCs with many flags take long to answer
   */
  async getFullNpcData(name: string, includeFlags = true): Promise<NpcData> {
    const npc = this.findNpc(name);
    const data: NpcData = {
      name: npc.getName(),
      id: npc.getId(),
      type: npc.getType() || DEFAULT_NPC_TYPE,
      level: npc.getLevel(),
      flags: {},
    };
    try {
      Object.assign(data, parseNpcDetails(await this.requestNpcDetails(npc.getId())));
    } catch (error) {
      log(`[NC] Left out the details of NPC ${name}: ${error}`);
    }
    if (includeFlags) {
      try {
        data.flags = await this.getNpcFlags(name);
      } catch (error) {
        log(`[NC] Left out the flags of NPC ${name}: ${error}`);
      }
    }
    return data;
  }

  /** One request at a time: the reply does not say which NPC it describes. */
  private requestNpcDetails(id: number): Promise<string> {
    const request = async () => {
      this.send(RemoteControlPacket.GETNPCPROPS, (packet) => packet.writeInt24(id));
      return this.requests.npcDetails.waitFor(id);
    };
    this.lastDetailsRequest = this.lastDetailsRequest.then(request, request);
    return this.lastDetailsRequest;
  }

  private findNpc(name: string): NPC {
    this.requireLogin();
    const npc = this.npcs.find(name);
    if (!npc) throw new Error('NPC not found');
    return npc;
  }

  private send(id: number, writePayload?: WritePayload): void {
    const { connection, codec } = this.requireLogin();
    connection.send(codec.cipher(Format.ZLIB, buildPacket(id, writePayload)));
  }

  private requireLogin(): { connection: ObservableConnection; codec: Codec } {
    const { connection, codec, isLoggedIn } = this;
    if (!connection || !codec || !isLoggedIn) throw new Error('Not logged in to server');
    return { connection, codec };
  }

  private packetHandlers(decoder: FrameDecoder): PacketHandlers {
    return ncPacketHandlers({
      events: this,
      requests: this.requests,
      npcs: this.npcs,
      classNames: this.classNames,
      confirmLogin: () => this.confirmLogin(),
      receiveWeaponList: (names) => {
        this.weaponNames = names;
        this.requests.weaponList.answerAll(names);
      },
      handleDisconnectMessage: (reason) =>
        this.handleDisconnectMessage(reason, decoder.diagnostics),
    });
  }

  private confirmLogin(): void {
    if (this.isLoggedIn) return;
    this.isLoggedIn = true;
    this.emit('loggedIn');
  }

  /** The server refuses a login with a disconnect message, which arrives as a `message` event. */
  private waitForLogin(): Promise<void> {
    return new Promise((resolve, reject) => {
      const stopWaiting = () => {
        clearTimeout(timer);
        this.off('loggedIn', onLoggedIn);
        this.off('message', onMessage);
      };
      const onLoggedIn = () => {
        stopWaiting();
        resolve();
      };
      const onMessage = (message: string) => {
        if (!message.includes('DISCONNECT')) return;
        stopWaiting();
        reject(new Error(message));
      };
      const timer = setTimeout(() => {
        stopWaiting();
        reject(new Error('Login timed out'));
      }, LOGIN_TIMEOUT_MS);
      this.on('loggedIn', onLoggedIn);
      this.on('message', onMessage);
    });
  }

  private startKeepAlive(): void {
    clearInterval(this.keepAliveTimer);
    this.keepAliveTimer = setInterval(() => {
      // Any request will do, and this one has a short answer.
      if (this.isLoggedIn) this.send(RemoteControlPacket.GETWEAPONLIST);
    }, KEEP_ALIVE_INTERVAL_MS);
  }

  private closeConnection(): void {
    clearInterval(this.keepAliveTimer);
    this.subscription?.unsubscribe();
    this.connection?.close();
    this.isLoggedIn = false;
    this.subscription = undefined;
    this.connection = undefined;
    this.codec = undefined;
  }

  private handleDisconnectMessage(reason: string, framing: FramingDiagnostics): void {
    if (!isPlausibleDisconnectReason(reason)) {
      const diagnostic = describeDisconnectArtifact(reason, framing);
      log(`[NC] Ignored a disconnect packet that is a framing artifact. ${diagnostic}`);
      this.emit(
        'message',
        '[WARN] Ignored a malformed disconnect packet (NC connection still up). ' +
          `Diagnostic: ${diagnostic}`,
      );
      return;
    }
    const isFatal = isFatalDisconnect(reason);
    log(`[NC] Disconnected by the server (fatal: ${isFatal}): ${reason}`);
    this.emit('message', `[DISCONNECT] ${reason}`);
    if (isFatal) this.credential = undefined;
    this.emit('disconnected', reason, isFatal);
    this.closeConnection();
  }

  private handleConnectionLost(reason: unknown): void {
    if (!this.connection) return;
    this.closeConnection();
    log(`[NC] Connection lost: ${reason}`);
    this.emit('message', `[NC] disconnected: ${String(reason)}`);
    if (this.credential) void this.reconnect();
  }

  private async reconnect(): Promise<void> {
    if (this.isReconnecting) return;
    this.isReconnecting = true;
    for (let attempt = 1; this.credential && !this.connection; attempt++) {
      if (attempt > MAX_RECONNECT_ATTEMPTS) {
        log(`[NC] Gave up after ${MAX_RECONNECT_ATTEMPTS} reconnect attempts`);
        this.credential = undefined;
        break;
      }
      try {
        await this.login(this.credential);
        log(`[NC] Reconnected at attempt ${attempt}`);
      } catch (error) {
        log(`[NC] Reconnect attempt ${attempt}/${MAX_RECONNECT_ATTEMPTS} failed: ${error}`);
        if (isFatalDisconnect(String(error))) {
          this.credential = undefined;
          break;
        }
        await delay(Math.min(RECONNECT_DELAY_STEP_MS * attempt, MAX_RECONNECT_DELAY_MS));
      }
    }
    this.isReconnecting = false;
  }
}

function buildLogin(credential: Credential): Buffer {
  return buildPacket(ClientType.CLIENTNPCCONTROL, (packet) => {
    packet.writeString(CLIENT_VERSION);
    packet.writeLength8String(credential.username);
    packet.writeLength8String(credential.password);
  });
}
