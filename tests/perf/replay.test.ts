import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readFramesFile,
  recordFrame,
  startFrameRecording,
  stopFrameRecording,
  type RecordedFrame,
} from '../../electron/perf/frame-recorder';
import { replayStream } from '../../electron/perf/replay';
import { setPerfEnabled, takeWindow } from '../../shared/perf/metrics';

const DRCLOG = 74;
const SPLAYERFLAGS = 124;
const UNKNOWN_PACKET = 210;
const RAW_MARKER = 0x84;

const packet = (id: number, body: Buffer = Buffer.alloc(0)): Buffer =>
  Buffer.concat([Buffer.from([(id + 0x20) & 0xff]), body, Buffer.from([0x0a])]);

const gint24 = (value: number): Buffer =>
  Buffer.from([
    ((value >>> 14) & 0x7f) + 0x20,
    ((value >>> 7) & 0x7f) + 0x20,
    (value & 0x7f) + 0x20,
  ]);

// A 150 KB RAWDATA packet (as file downloads arrive) split across two frames, each too large
// for one 64 KB wire frame once re-encrypted: exercises reassembly and splitting.
const rawInner = Buffer.concat([
  Buffer.from([(UNKNOWN_PACKET + 0x20) & 0xff]),
  randomBytes(150_000),
]);
const rawPacket = Buffer.concat([
  Buffer.from([RAW_MARKER]),
  gint24(rawInner.length + 1),
  Buffer.from([0x0a]),
  rawInner,
  Buffer.from([0x0a]),
]);

const rcFrames: RecordedFrame[] = [
  {
    stream: 'rc',
    ms: 0,
    data: Buffer.concat([
      packet(DRCLOG, Buffer.from('one', 'latin1')),
      packet(DRCLOG, Buffer.from('two', 'latin1')),
    ]),
  },
  { stream: 'rc', ms: 50, data: rawPacket.subarray(0, 70_000) },
  {
    stream: 'rc',
    ms: 100,
    data: Buffer.concat([
      rawPacket.subarray(70_000),
      packet(DRCLOG, Buffer.from('three', 'latin1')),
    ]),
  },
];
const ncFrames: RecordedFrame[] = [
  { stream: 'nc', ms: 0, data: packet(SPLAYERFLAGS) },
  { stream: 'nc', ms: 10, data: packet(SPLAYERFLAGS) },
];

describe('frame recording', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'graal-perf-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('round-trips frames byte for byte and ignores a truncated trailing record', async () => {
    const file = path.join(dir, 'test.frames');
    const recorded = [...rcFrames, ...ncFrames];
    startFrameRecording(file, { server: 'Test', appVersion: '9.9.9' });
    for (const frame of recorded) recordFrame(frame.stream, frame.data);
    const { bytes, closed } = stopFrameRecording();
    await closed;
    recordFrame('rc', Buffer.from('after stop'));

    const { header, frames } = readFramesFile(file);
    expect(header).toMatchObject({ server: 'Test', version: 1 });
    expect(frames).toHaveLength(recorded.length);
    frames.forEach((frame, i) => {
      expect(frame.stream).toBe(recorded[i].stream);
      expect(frame.data.equals(recorded[i].data)).toBe(true);
    });
    expect(bytes).toBe(frames.reduce((sum, f) => sum + 9 + f.data.length, 0));

    fs.appendFileSync(file, Buffer.from([0, 1, 2]));
    expect(readFramesFile(file).frames).toHaveLength(recorded.length);
  });
});

describe('replay through the real clients', () => {
  beforeEach(() => {
    // The clients log every DRCLOG line.
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    setPerfEnabled(true);
    takeWindow();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setPerfEnabled(false);
  });

  it('dispatches every RC packet, including a RAWDATA packet split across frames', async () => {
    const result = await replayStream('rc', rcFrames, Infinity);
    const window = takeWindow();

    expect(result.frames).toBe(3);
    expect(result.bytes).toBe(rcFrames.reduce((n, f) => n + f.data.length, 0));
    expect(window.timers['rc.pkt.SLOGINDATA']?.n).toBe(1);
    expect(window.timers['rc.pkt.DRCLOG']?.n).toBe(3);
    expect(window.timers[`rc.pkt.${UNKNOWN_PACKET}`]).toMatchObject({
      n: 1,
      size: rawInner.length,
    });
    expect(window.counters['rc.rx.bytes']?.sum ?? 0).toBeGreaterThan(150_000);
    expect(window.timers['rc.decipher']?.n ?? 0).toBeGreaterThanOrEqual(4);
  });

  it('dispatches every NC packet', async () => {
    const result = await replayStream('nc', ncFrames, Infinity);
    expect(result.frames).toBe(2);
    expect(takeWindow().timers['nc.pkt.SPLAYERFLAGS']?.n).toBe(2);
  });

  it('follows the recorded timing when paced', async () => {
    const paced = await replayStream('rc', rcFrames, 2);
    expect(paced.wallMs).toBeGreaterThanOrEqual(40);
  });
});
