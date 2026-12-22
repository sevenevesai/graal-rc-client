import type { WritePayload } from '../util/packet-writer';

/** Sends packets over a logged-in connection. Both methods throw when there is none. */
export interface PacketSender {
  send(id: number, writePayload?: WritePayload): void;
  /** Sends bytes that already form complete packets, in one frame. */
  sendBytes(packets: Buffer): void;
}
