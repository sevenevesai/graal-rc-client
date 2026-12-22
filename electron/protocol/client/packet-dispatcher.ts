import { metricNames, perfEnd, perfNow } from '../../../shared/perf/metrics';
import { log } from '../../logger';
import { serverPacketName } from '../packets/server-packet-type';
import { PacketReader } from '../util/packet-reader';

/** `payload` is the packet without its id byte. */
export type PacketHandler = (payload: Buffer, packet: Buffer) => void;
export type PacketHandlers = Readonly<Partial<Record<number, PacketHandler>>>;

/**
 * Passes each packet to the handler for its id. An error in one handler is logged and does not
 * affect later packets. Packets without a handler are dropped.
 */
export function createPacketDispatcher(
  label: 'rc' | 'nc',
  handlers: PacketHandlers,
): (packet: Buffer) => void {
  const metricName = metricNames(`${label}.pkt`, serverPacketName);

  return (packet) => {
    if (packet.length === 0) return;
    // Covers parsing plus everything that listens to the client's events, which run synchronously.
    const t0 = perfNow();
    const type = new PacketReader(packet).readInt8();
    try {
      handlers[type]?.(packet.subarray(1), packet);
    } catch (error) {
      log(
        `[${label.toUpperCase()}] Could not handle packet ${serverPacketName(type)} ` +
          `(${packet.length} bytes): ${error}`,
      );
    } finally {
      perfEnd(metricName(type), t0, packet.length);
    }
  };
}
