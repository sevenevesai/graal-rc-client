import * as net from 'node:net';
import * as zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { Codec } from '../protocol/codec/codec';
import { Format } from '../protocol/codec/format';
import { ServerPacketType } from '../protocol/packets/server-packet-type';
import { Credential } from '../protocol/connection/credential';
import { RCClient } from '../protocol/client/rc-client';
import { NCClient } from '../protocol/client/nc-client';
import type { FrameStream, RecordedFrame } from './frame-recorder';

/**
 * Offline replay of recorded frames through the real client pipeline.
 *
 * startReplayServer() is a local stand-in for an RC or NC server that streams recorded
 * frames to a real client; replayStream() drives one RCClient/NCClient through it.
 *
 * It waits for the client's login packet, re-encrypts every recorded frame exactly as
 * the server would (RC: Gen5 DYNAMIC with the client's chosen seed; NC: ZLIB), then
 * writes them and half-closes. Encoding finishes before the first byte is written and
 * `onWriteStart` fires right then, so callers can exclude server-side work from timing.
 *
 * Accepts a single connection: a client that reconnects after the stream ends gets
 * ECONNREFUSED instead of a second replay.
 */

export interface ReplayServerOptions {
  /** Multiplier on recorded timing; Infinity writes everything at once. */
  speed: number;
  /** Called synchronously just before the first frame is written. */
  onWriteStart?: () => void;
}

export interface ReplayResult {
  frames: number;
  /** Decrypted payload bytes (what the client's codec reproduces). */
  bytes: number;
  /** Encrypted bytes on the wire, including length prefixes. */
  wireBytes: number;
}

export interface ReplayServer {
  port: number;
  /** Resolves once the client has read the whole stream (it closed its side after our FIN). */
  done: Promise<ReplayResult>;
  close(): void;
}

const MAX_WIRE_FRAME = 0xffff;
/** Packet type byte + terminator: an SLOGINDATA packet, which both clients treat as login success. */
const LOGIN_OK_FRAME = Buffer.from([(ServerPacketType.SLOGINDATA + 0x20) & 0xff, 0x0a]);

function startReplayServer(
  stream: FrameStream,
  frames: readonly RecordedFrame[],
  opts: ReplayServerOptions,
): Promise<ReplayServer> {
  return new Promise((resolve, reject) => {
    let finish!: (r: ReplayResult) => void;
    let fail!: (e: Error) => void;
    const done = new Promise<ReplayResult>((res, rej) => {
      finish = res;
      fail = rej;
    });
    let accepted = false;

    const server = net.createServer((socket) => {
      if (accepted) {
        socket.destroy();
        return;
      }
      accepted = true;
      server.close();
      socket.setNoDelay(true);
      socket.on('error', (err) => fail(err));

      let pending = Buffer.alloc(0);
      let replying = false;
      socket.on('data', (chunk: Buffer) => {
        if (replying) return; // client requests (pings, list fetches) are ignored
        pending = Buffer.concat([pending, chunk]);
        if (pending.length < 2) return;
        const len = pending.readUInt16BE(0);
        if (pending.length < 2 + len) return;
        replying = true;
        try {
          const codec = codecForLogin(stream, pending.subarray(2, 2 + len));
          const encoded = encodeAll(stream, codec, frames);
          socket.once('end', () => finish(encoded.result));
          writeAll(socket, encoded, frames, opts);
        } catch (err) {
          fail(err instanceof Error ? err : new Error(String(err)));
          socket.destroy();
        }
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as net.AddressInfo;
      resolve({ port: addr.port, done, close: () => server.close() });
    });
  });
}

function codecForLogin(stream: FrameStream, loginFrame: Buffer): Codec {
  if (stream === 'nc') return new Codec(0);
  // RC login is ZLIB without scrambling: [type][seed][...], each byte offset by 0x20.
  const login = zlib.inflateSync(loginFrame);
  if (login.length < 2) throw new Error('RC login packet too short to carry a seed');
  return new Codec((login[1] - 0x20) & 0xff);
}

interface EncodedStream {
  login: Buffer[];
  /** Wire frames per recorded frame (more than one when a frame had to be split). */
  perFrame: Buffer[][];
  result: ReplayResult;
}

/** Encode in recorded order; the codec's scrambler state advances per frame like the server's. */
function encodeAll(
  stream: FrameStream,
  codec: Codec,
  frames: readonly RecordedFrame[],
): EncodedStream {
  const format = stream === 'rc' ? Format.DYNAMIC : Format.ZLIB;
  let wireBytes = 0;
  const encodeOne = (plain: Buffer, out: Buffer[]): Buffer[] => {
    // A frame whose ciphertext would overflow the 2-byte length header is split; the
    // client's game-packet operator reassembles across frames, so meaning is unchanged.
    // Size is checked before cipher() because the scrambler state can't be rewound.
    if (plain.length > 60000 && zlib.deflateSync(plain).length + 1 > MAX_WIRE_FRAME) {
      const mid = plain.length >> 1;
      encodeOne(plain.subarray(0, mid), out);
      encodeOne(plain.subarray(mid), out);
      return out;
    }
    const enc = codec.cipher(format, plain);
    const framed = Buffer.allocUnsafe(2 + enc.length);
    framed.writeUInt16BE(enc.length, 0);
    enc.copy(framed, 2);
    wireBytes += framed.length;
    out.push(framed);
    return out;
  };

  const login = encodeOne(LOGIN_OK_FRAME, []);
  let bytes = 0;
  const perFrame = frames.map((f) => {
    bytes += f.data.length;
    return encodeOne(f.data, []);
  });
  return { login, perFrame, result: { frames: frames.length, bytes, wireBytes } };
}

function writeAll(
  socket: net.Socket,
  encoded: EncodedStream,
  frames: readonly RecordedFrame[],
  opts: ReplayServerOptions,
): void {
  opts.onWriteStart?.();
  if (!Number.isFinite(opts.speed)) {
    socket.end(Buffer.concat([...encoded.login, ...encoded.perFrame.flat()]));
    return;
  }
  for (const b of encoded.login) socket.write(b);
  const t0 = Date.now();
  const base = frames[0]?.ms ?? 0;
  const dueAt = (i: number): number => (frames[i].ms - base) / opts.speed;
  let i = 0;
  const pump = (): void => {
    while (i < frames.length && dueAt(i) <= Date.now() - t0) {
      for (const b of encoded.perFrame[i]) socket.write(b);
      i++;
    }
    if (i >= frames.length) socket.end();
    else setTimeout(pump, Math.max(0, dueAt(i) - (Date.now() - t0)));
  };
  pump();
}

export interface ReplayTiming {
  /** From the first byte written to the client having read everything. */
  wallMs: number;
  /** Process CPU over the same span (client work plus the server's socket writes). */
  cpuMs: number;
  frames: number;
  bytes: number;
}

const LOGIN_TIMEOUT_MS = 30_000;

/** Replay one recorded stream into a fresh client and time it. */
export async function replayStream(
  stream: FrameStream,
  frames: readonly RecordedFrame[],
  speed: number,
): Promise<ReplayTiming> {
  let t0 = 0;
  let cpu0: NodeJS.CpuUsage | undefined;
  const server = await startReplayServer(stream, frames, {
    speed,
    onWriteStart: () => {
      t0 = performance.now();
      cpu0 = process.cpuUsage();
    },
  });
  // Stop the clock when the client has read everything, before teardown.
  const finished = server.done.then((result) => ({
    result,
    wallMs: performance.now() - t0,
    cpu: process.cpuUsage(cpu0),
  }));
  const address = { host: '127.0.0.1', port: server.port };
  const credential = new Credential('replay', 'replay');
  try {
    if (stream === 'rc') {
      const rc = new RCClient(address);
      try {
        await withTimeout(rc.login(credential), LOGIN_TIMEOUT_MS, 'RC login');
        await finished;
      } finally {
        rc.disconnect();
      }
    } else {
      const nc = new NCClient(address);
      // The NC client auto-reconnects when its stream completes; its 'disconnected'
      // message is emitted synchronously before that check, so cancel it there.
      nc.on('message', (msg: string) => {
        if (msg.includes('disconnected')) nc.disconnect();
      });
      try {
        await withTimeout(nc.login(credential), LOGIN_TIMEOUT_MS, 'NC login');
        await finished;
      } finally {
        nc.disconnect();
      }
    }
  } finally {
    server.close();
  }
  const { result, wallMs, cpu } = await finished;
  return {
    wallMs,
    cpuMs: (cpu.user + cpu.system) / 1000,
    frames: result.frames,
    bytes: result.bytes,
  };
}

async function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
