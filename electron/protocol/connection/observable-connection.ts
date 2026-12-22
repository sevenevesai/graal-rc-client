import * as net from 'node:net';
import { type Observable, Subject } from 'rxjs';
import { perfCount, perfEnd, perfGauge, perfNow } from '../../../shared/perf/metrics';
import { log } from '../../logger';
import type { ServerAddress } from './server-address';

const CONNECT_TIMEOUT_MS = 5000;
/** Every frame starts with its length as a big-endian UInt16. */
const LENGTH_BYTES = 2;

/** A TCP connection that sends and receives length-prefixed frames. */
export class ObservableConnection {
  private readonly frames = new Subject<Buffer>();
  private readonly sentBytesMetric: string;
  /** Completes when the socket closes and errors when it fails. */
  readonly inbound$: Observable<Buffer> = this.frames.asObservable();

  /** @param label metric namespace of the connection: `rc`, `nc` or `ls` */
  static connect(address: ServerAddress, label: string): Promise<ObservableConnection> {
    return new Promise((resolve, reject) => {
      const socket = new net.Socket();
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`Connection timeout after ${CONNECT_TIMEOUT_MS}ms`));
      }, CONNECT_TIMEOUT_MS);
      const onConnectError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };

      socket.once('error', onConnectError);
      socket.connect(address.port, address.host, () => {
        clearTimeout(timer);
        socket.off('error', onConnectError);
        socket.setKeepAlive(true);
        // Requests are small and each waits for a reply; Nagle's algorithm would delay them.
        socket.setNoDelay(true);
        resolve(new ObservableConnection(socket, label));
      });
    });
  }

  private constructor(
    private readonly socket: net.Socket,
    private readonly label: string,
  ) {
    this.sentBytesMetric = `${label}.tx.bytes`;
    this.receiveFrames();
    socket.on('close', () => this.frames.complete());
    socket.on('error', (error) => {
      log(`[Connection] ${label} socket error: ${error.message}`);
      this.frames.error(error);
    });
  }

  send(frame: Buffer): void {
    const header = Buffer.alloc(LENGTH_BYTES);
    header.writeUInt16BE(frame.length);
    this.socket.write(Buffer.concat([header, frame]));
    perfCount(this.sentBytesMetric, LENGTH_BYTES + frame.length);
  }

  close(): void {
    if (!this.socket.destroyed) this.socket.end();
  }

  private receiveFrames(): void {
    const chunkMetric = `net.${this.label}.chunk`;
    const bytesMetric = `${this.label}.rx.bytes`;
    const pendingMetric = `${this.label}.rx.pending`;
    let pending: Buffer = Buffer.alloc(0);

    this.socket.on('data', (chunk: Buffer) => {
      // Times everything downstream too: decoding, framing and packet handling run synchronously
      // inside frames.next().
      const t0 = perfNow();
      perfCount(bytesMetric, chunk.length);
      pending = Buffer.concat([pending, chunk]);

      while (pending.length >= LENGTH_BYTES) {
        const end = LENGTH_BYTES + pending.readUInt16BE(0);
        if (end === LENGTH_BYTES || pending.length < end) break;
        const frame = pending.subarray(LENGTH_BYTES, end);
        pending = pending.subarray(end);
        this.frames.next(frame);
      }

      perfGauge(pendingMetric, pending.length);
      perfEnd(chunkMetric, t0, chunk.length);
    });
  }
}
