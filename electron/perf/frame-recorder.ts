import * as fs from 'node:fs';

/**
 * Records decrypted inbound frames (the codec's output, before game-packet framing)
 * so a session can be replayed through the real client pipeline offline.
 *
 * File layout: one JSON header line, then binary records
 *   [u8 stream][u32le ms since start][u32le length][payload]
 * Frames contain chat, PMs, player accounts and scripts: the file stays local.
 */

export type FrameStream = 'rc' | 'nc';
const STREAM_CODES: Record<FrameStream, number> = { rc: 0, nc: 1 };
const STREAMS: readonly FrameStream[] = ['rc', 'nc'];
const MAGIC = 'graal-rc-frames';
const RECORD_HEADER_BYTES = 9;

export interface FramesHeader {
  magic: typeof MAGIC;
  version: 1;
  /** Epoch ms of the first record's time base. */
  startedAt: number;
  server: string;
  appVersion: string;
}

export interface RecordedFrame {
  stream: FrameStream;
  ms: number;
  data: Buffer;
}

let out: fs.WriteStream | null = null;
let startedAt = 0;
let bytesWritten = 0;

export function startFrameRecording(
  filePath: string,
  meta: { server: string; appVersion: string },
): void {
  stopFrameRecording();
  startedAt = Date.now();
  bytesWritten = 0;
  const header: FramesHeader = {
    magic: MAGIC,
    version: 1,
    startedAt,
    server: meta.server,
    appVersion: meta.appVersion,
  };
  out = fs.createWriteStream(filePath);
  out.on('error', (err) => {
    console.error('[Perf] Frame recording failed, stopping:', err.message);
    out = null;
  });
  out.write(JSON.stringify(header) + '\n');
}

/** Returns bytes written and a promise that settles once the file is flushed and closed. */
export function stopFrameRecording(): { bytes: number; closed: Promise<void> } {
  const stream = out;
  out = null;
  const closed = stream
    ? new Promise<void>((resolve) => {
        stream.once('close', () => resolve());
        stream.end();
      })
    : Promise.resolve();
  return { bytes: bytesWritten, closed };
}

/** Called by the clients for every successfully decrypted frame. No-op unless recording. */
export function recordFrame(stream: FrameStream, data: Buffer): void {
  if (!out || data.length === 0) return;
  const head = Buffer.allocUnsafe(RECORD_HEADER_BYTES);
  head.writeUInt8(STREAM_CODES[stream], 0);
  head.writeUInt32LE(Date.now() - startedAt, 1);
  head.writeUInt32LE(data.length, 5);
  // The client keeps using `data`; write a copy so later mutation can't corrupt the file.
  out.write(Buffer.concat([head, data]));
  bytesWritten += RECORD_HEADER_BYTES + data.length;
}

export function readFramesFile(filePath: string): {
  header: FramesHeader;
  frames: RecordedFrame[];
} {
  const buf = fs.readFileSync(filePath);
  const nl = buf.indexOf(0x0a);
  if (nl < 0) throw new Error(`${filePath}: missing header line`);
  const header = JSON.parse(buf.toString('utf8', 0, nl)) as FramesHeader;
  if (header.magic !== MAGIC || header.version !== 1)
    throw new Error(`${filePath}: not a v1 frames file`);

  const frames: RecordedFrame[] = [];
  let pos = nl + 1;
  while (pos + RECORD_HEADER_BYTES <= buf.length) {
    const stream = STREAMS[buf.readUInt8(pos)];
    const ms = buf.readUInt32LE(pos + 1);
    const len = buf.readUInt32LE(pos + 5);
    const start = pos + RECORD_HEADER_BYTES;
    if (!stream || start + len > buf.length) {
      // A crash mid-write leaves a truncated tail; everything before it is valid.
      console.warn(
        `[Perf] ${filePath}: truncated or corrupt record at byte ${pos}, ignoring the rest`,
      );
      break;
    }
    frames.push({ stream, ms, data: buf.subarray(start, start + len) });
    pos = start + len;
  }
  return { header, frames };
}
