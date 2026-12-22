import { type Observable, Subject } from 'rxjs';
import { Codec } from '../codec/codec';
import { Format } from '../codec/format';
import { ClientType } from '../connection/client-type';
import type { Credential } from '../connection/credential';
import { ObservableConnection } from '../connection/observable-connection';
import { PacketReader } from '../util/packet-reader';
import { buildPacket } from '../util/packet-writer';
import { readServerList, type Server } from './server';
import { ServerListReply, ServerListRequest } from './server-list-packet';

const LIST_SERVER_ADDRESS = { host: 'listserver.graalonline.com', port: 14922 };
/** Any value works; the client picks it and announces it in the first packet. */
const CODEC_SEED = 4;
const CLIENT_VERSION = 'G3D30123';

/** Logs in to the list server, which checks the account and sends the list of game servers. */
export class ServerListConnection {
  private connection?: ObservableConnection;
  private readonly codec = new Codec(CODEC_SEED);
  private readonly list = new Subject<Server[]>();

  /**
   * Emits the list, or an empty one when the server hangs up without sending it. Errors when the
   * login is refused or the connection fails.
   */
  readonly servers$: Observable<Server[]> = this.list.asObservable();

  async connect(credential: Credential): Promise<void> {
    const connection = await ObservableConnection.connect(LIST_SERVER_ADDRESS, 'ls');
    this.connection = connection;
    connection.inbound$.subscribe({
      next: (frame) => this.handleFrame(frame),
      error: (error) => this.list.error(error),
      complete: () => {
        this.list.next([]);
        this.list.complete();
      },
    });
    connection.send(this.codec.cipher(Format.ZLIB, handshakePacket()));
    connection.send(this.codec.cipher(Format.DYNAMIC, loginPacket(credential)));
  }

  close(): void {
    this.connection?.close();
  }

  private handleFrame(frame: Buffer): void {
    try {
      const reader = PacketReader.tolerant(this.codec.decipher(Format.DYNAMIC, frame));
      const type = reader.readInt8();
      if (type === ServerListReply.SERVERS) this.list.next(readServerList(reader));
      else if (type === ServerListReply.ERROR) this.list.error(new Error(reader.readString()));
    } catch (error) {
      this.list.error(new Error(`Could not decode the server list: ${error}`));
    }
  }
}

function handshakePacket(): Buffer {
  return buildPacket(ClientType.CLIENTPLAYER4, (packet) => {
    packet.writeInt8(CODEC_SEED);
    packet.writeString(CLIENT_VERSION);
    packet.writeString('rc2');
  });
}

function loginPacket(credential: Credential): Buffer {
  return buildPacket(ServerListRequest.LOGIN, (packet) => {
    packet.writeLength8String(credential.username);
    packet.writeLength8String(credential.password);
  });
}
