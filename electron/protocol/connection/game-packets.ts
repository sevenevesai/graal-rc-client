import { Observable, type OperatorFunction } from 'rxjs';
import { perfGauge } from '../../../shared/perf/metrics';
import { ServerPacketType } from '../packets/server-packet-type';
import { PacketReader } from '../util/packet-reader';

const PACKET_END = 0x0a;
/** Encoded id of the RAWDATA packet. */
const RAW_MARKER = ServerPacketType.SRAWDATA + 0x20;
/** Marker, Int24 length and newline. */
const RAW_HEADER_BYTES = 5;

/**
 * Splits decoded frames into game packets, which do not line up with frames: one frame can hold
 * many packets and one packet can span many frames.
 *
 * - Plain packet: `[id][payload]\n`, where the payload has no newline.
 * - Raw packet: `[RAWDATA][Int24 length]\n[inner packet]`, where the length covers the inner packet
 *   including its own closing newline. The inner packet is emitted without the wrapper.
 *
 * @param label metric namespace of the owning connection
 */
export function splitGamePackets(label: 'rc' | 'nc'): OperatorFunction<Buffer, Buffer> {
  const pendingMetric = `${label}.frame.pending`;
  return (frames) =>
    new Observable((subscriber) => {
      let pending: Buffer = Buffer.alloc(0);
      return frames.subscribe({
        next: (frame) => {
          pending = Buffer.concat([pending, frame]);
          for (let next = takePacket(pending); next; next = takePacket(pending)) {
            pending = next.rest;
            subscriber.next(next.packet);
          }
          perfGauge(pendingMetric, pending.length);
        },
        error: (error) => subscriber.error(error),
        complete: () => subscriber.complete(),
      });
    });
}

/** The first packet in `data`, or null while it is still incomplete. */
function takePacket(data: Buffer): { packet: Buffer; rest: Buffer } | null {
  if (data[0] === RAW_MARKER) return takeRawPacket(data);
  const end = data.indexOf(PACKET_END);
  if (end < 0) return null;
  return { packet: data.subarray(0, end), rest: data.subarray(end + 1) };
}

function takeRawPacket(data: Buffer): { packet: Buffer; rest: Buffer } | null {
  if (data.length < RAW_HEADER_BYTES) return null;
  const end = RAW_HEADER_BYTES + new PacketReader(data.subarray(1)).readInt24();
  if (data.length < end) return null;
  const inner = data.subarray(RAW_HEADER_BYTES, end);
  const packet = inner.at(-1) === PACKET_END ? inner.subarray(0, -1) : inner;
  return { packet, rest: data.subarray(end) };
}
