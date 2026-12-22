import { Subject } from 'rxjs';
import { onTestFinished, vi } from 'vitest';
import { NCClient } from '../../electron/protocol/client/nc-client';
import { RCClient } from '../../electron/protocol/client/rc-client';
import { Codec, type OutboundFormat } from '../../electron/protocol/codec/codec';
import { Format } from '../../electron/protocol/codec/format';
import { Credential } from '../../electron/protocol/connection/credential';
import { ObservableConnection } from '../../electron/protocol/connection/observable-connection';
import { ServerPacketType } from '../../electron/protocol/packets/server-packet-type';
import { buildPacket, type WritePayload } from '../../electron/protocol/util/packet-writer';

export interface SentPacket {
  readonly id: number;
  readonly payload: string;
}

/** The server end of a client's connection, without a socket. */
export class FakeServer {
  readonly sent: SentPacket[] = [];
  isClosed = false;
  private readonly frames = new Subject<Buffer>();
  private codec?: Codec;

  constructor(private readonly format: OutboundFormat) {}

  readonly connection = {
    inbound$: this.frames.asObservable(),
    send: (frame: Buffer) => this.receive(frame),
    close: () => {
      this.isClosed = true;
    },
  } as unknown as ObservableConnection;

  /** Resolves when the client waits for the outcome of its login. */
  async loginSent(): Promise<void> {
    await vi.waitFor(() => {
      if (this.sent.length === 0) throw new Error('No login yet');
    });
  }

  reply(id: number, writePayload?: WritePayload): void {
    this.sendFrame(buildPacket(id, writePayload));
  }

  replyText(id: number, text: string): void {
    this.reply(id, (packet) => packet.writeString(text));
  }

  sendFrame(packets: Buffer): void {
    if (!this.codec) throw new Error('The client has not logged in yet');
    this.sendRawFrame(this.codec.cipher(this.format, packets));
  }

  sendRawFrame(frame: Buffer): void {
    this.frames.next(frame);
  }

  hangUp(): void {
    this.frames.complete();
  }

  sentWithId(id: number): string[] {
    return this.sent.filter((packet) => packet.id === id).map((packet) => packet.payload);
  }

  private receive(frame: Buffer): void {
    let packets: Buffer;
    if (this.codec) {
      packets = this.codec.decipher(this.format, frame);
    } else {
      // Logins are always plain zlib. The RC login carries the seed for everything after it.
      packets = new Codec(0).decipher(Format.ZLIB, frame);
      this.codec = new Codec(this.format === Format.ZLIB ? 0 : (packets[1] - 0x20) & 0xff);
    }
    this.sent.push({
      id: (packets[0] - 0x20) & 0xff,
      payload: packets.toString('latin1', 1, packets.length - 1),
    });
  }
}

const ADDRESS = { host: 'example.org', port: 14900 };
export const CREDENTIAL = new Credential('player1', 'secret');

export function mockConnection(format: OutboundFormat): FakeServer {
  const server = new FakeServer(format);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(ObservableConnection, 'connect').mockResolvedValue(server.connection);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  return server;
}

export async function connectRc(): Promise<{ rc: RCClient; server: FakeServer }> {
  const server = mockConnection(Format.DYNAMIC);
  const rc = new RCClient(ADDRESS);
  onTestFinished(() => rc.disconnect());
  const login = rc.login(CREDENTIAL);
  await server.loginSent();
  server.reply(ServerPacketType.SLOGINDATA);
  await login;
  return { rc, server };
}

export async function connectNc(): Promise<{ nc: NCClient; server: FakeServer }> {
  const server = mockConnection(Format.ZLIB);
  const nc = new NCClient(ADDRESS);
  onTestFinished(() => nc.disconnect());
  const login = nc.login(CREDENTIAL);
  await server.loginSent();
  server.reply(ServerPacketType.UNLIMITEDSIG);
  await login;
  return { nc, server };
}
