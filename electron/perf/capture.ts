import {
  emptyWindow,
  mergeInto,
  type MetricsWindow,
  type PerfEvent,
} from '../../shared/perf/metrics';
import type { LoopStats } from './node-sampler';

/**
 * Capture file format (JSONL) and its analysis. A capture is a header line followed by
 * one `window` line per sampling interval; replay benches append `replay-run` lines.
 * Written by the app (electron/perf-session.ts) and by scripts/perf-replay.ts, read by
 * scripts/perf-report.ts and the live /perf endpoint.
 */

export interface CaptureHeader {
  kind: 'header';
  version: 1;
  source: 'app' | 'replay';
  startedAt: number;
  appVersion: string;
  server: string | null;
  platform: string;
  /** Free-form context: replay options, frames file, dev/packaged. */
  notes?: Record<string, string | number | boolean>;
}

/** One OS process from Electron's app.getAppMetrics(). */
export interface ProcStat {
  /** 'main', 'renderer:main', 'renderer:popup', 'gpu', 'utility', ... */
  label: string;
  pid: number;
  /** Percent of one core since the previous sample. */
  cpuPct: number;
  wakeups: number;
  memMb: number;
}

export interface CaptureWindow {
  kind: 'window';
  main: MetricsWindow;
  loop: LoopStats;
  procs: ProcStat[];
  /** Renderer + preload metrics keyed by window ('main', 'popup:<id>'). */
  renderers: Record<string, MetricsWindow>;
}

export interface ReplayRun {
  kind: 'replay-run';
  run: number;
  stream: 'rc' | 'nc';
  /** From the first byte written to the client having read everything. */
  wallMs: number;
  /** Process CPU over the same span (client work plus the replay server's socket writes). */
  cpuMs: number;
  frames: number;
  bytes: number;
  metricsEnabled: boolean;
}

export type CaptureLine = CaptureHeader | CaptureWindow | ReplayRun;

export interface Capture {
  header: CaptureHeader;
  windows: CaptureWindow[];
  runs: ReplayRun[];
}

export function parseCapture(text: string): Capture {
  let header: CaptureHeader | null = null;
  const windows: CaptureWindow[] = [];
  const runs: ReplayRun[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let obj: CaptureLine;
    try {
      obj = JSON.parse(line) as CaptureLine;
    } catch {
      // The app may have been killed mid-line; the last line can be partial.
      continue;
    }
    if (obj.kind === 'header') header = obj;
    else if (obj.kind === 'window') windows.push(obj);
    else if (obj.kind === 'replay-run') runs.push(obj);
  }
  if (!header) throw new Error('capture has no header line');
  return { header, windows, runs };
}

/** A main-thread stall: the event loop was late by at least this much within a window. */
export const STALL_MS = 100;

export interface LoopSummary {
  /** Null when no window could measure utilization (Electron main process). */
  eluMean: number | null;
  delayP99Mean: number;
  delayMax: number;
  /** Windows whose worst loop delay reached STALL_MS. */
  stallWindows: number;
  cpuPctMean: number;
  heapMbMax: number;
  rssMbMax: number;
}

export interface ProcSummary {
  /** Windows in which this process existed. */
  windows: number;
  cpuMean: number;
  cpuMax: number;
  wakeupsMean: number;
  memMbMax: number;
}

export interface Segment {
  label: string;
  startedAt: number;
  seconds: number;
  loop: LoopSummary;
  procs: Record<string, ProcSummary>;
  rxBytesPerSec: number;
  longTasks: number;
}

export interface CaptureSummary {
  header: CaptureHeader;
  seconds: number;
  windowCount: number;
  main: MetricsWindow;
  renderer: MetricsWindow;
  loop: LoopSummary;
  procs: Record<string, ProcSummary>;
  segments: Segment[];
  runs: ReplayRun[];
}

/** Events that start a new report segment: session lifecycle, user marks, tool switches. */
function isSegmentBoundary(e: PerfEvent): boolean {
  return e.name === 'mark' || e.name === 'ui.tool' || e.name.startsWith('session.');
}

function segmentLabel(e: PerfEvent): string {
  if (e.name === 'mark') return `mark: ${e.detail ?? ''}`;
  if (e.name === 'ui.tool') return `tool: ${e.detail ?? ''}`;
  return `${e.name.slice('session.'.length)}${e.detail ? ` (${e.detail})` : ''}`;
}

export function summarize(capture: Capture): CaptureSummary {
  const { windows } = capture;
  const main = emptyWindow();
  const renderer = emptyWindow();
  for (const w of windows) {
    mergeInto(main, w.main);
    for (const r of Object.values(w.renderers)) mergeInto(renderer, r);
  }
  return {
    header: capture.header,
    seconds: totalSeconds(windows),
    windowCount: windows.length,
    main,
    renderer,
    loop: summarizeLoop(windows),
    procs: summarizeProcs(windows),
    segments: segmentize(windows),
    runs: capture.runs,
  };
}

function totalSeconds(windows: readonly CaptureWindow[]): number {
  let ms = 0;
  for (const w of windows) ms += Math.max(0, w.main.t1 - w.main.t0);
  return ms / 1000;
}

function summarizeLoop(windows: readonly CaptureWindow[]): LoopSummary {
  const n = Math.max(1, windows.length);
  let elu = 0,
    eluN = 0,
    p99 = 0,
    max = 0,
    stalls = 0,
    cpu = 0,
    heap = 0,
    rss = 0;
  for (const { loop } of windows) {
    if (loop.elu !== null) {
      elu += loop.elu;
      eluN++;
    }
    p99 += loop.delayP99;
    cpu += loop.cpuPct;
    if (loop.delayMax > max) max = loop.delayMax;
    if (loop.delayMax >= STALL_MS) stalls++;
    if (loop.heapMb > heap) heap = loop.heapMb;
    if (loop.rssMb > rss) rss = loop.rssMb;
  }
  return {
    eluMean: eluN ? elu / eluN : null,
    delayP99Mean: p99 / n,
    delayMax: max,
    stallWindows: stalls,
    cpuPctMean: cpu / n,
    heapMbMax: heap,
    rssMbMax: rss,
  };
}

function summarizeProcs(windows: readonly CaptureWindow[]): Record<string, ProcSummary> {
  const acc = new Map<
    string,
    { cpu: number; cpuMax: number; wake: number; mem: number; n: number }
  >();
  for (const w of windows) {
    // Several processes can share a label (two popups); sum them within the window.
    const perLabel = new Map<string, { cpu: number; wake: number; mem: number }>();
    for (const p of w.procs) {
      const cur = perLabel.get(p.label) ?? { cpu: 0, wake: 0, mem: 0 };
      cur.cpu += p.cpuPct;
      cur.wake += p.wakeups;
      cur.mem += p.memMb;
      perLabel.set(p.label, cur);
    }
    for (const [label, v] of perLabel) {
      const a = acc.get(label) ?? { cpu: 0, cpuMax: 0, wake: 0, mem: 0, n: 0 };
      a.cpu += v.cpu;
      a.wake += v.wake;
      a.n++;
      if (v.cpu > a.cpuMax) a.cpuMax = v.cpu;
      if (v.mem > a.mem) a.mem = v.mem;
      acc.set(label, a);
    }
  }
  const out: Record<string, ProcSummary> = {};
  for (const [label, a] of acc) {
    out[label] = {
      windows: a.n,
      cpuMean: a.cpu / a.n,
      cpuMax: a.cpuMax,
      wakeupsMean: a.wake / a.n,
      memMbMax: a.mem,
    };
  }
  return out;
}

function segmentize(windows: readonly CaptureWindow[]): Segment[] {
  const segments: Segment[] = [];
  let label = 'start';
  let startedAt = windows[0]?.main.t0 ?? 0;
  let current: CaptureWindow[] = [];
  const flush = (): void => {
    if (current.length === 0) return;
    const seconds = totalSeconds(current);
    let rx = 0,
      longTasks = 0;
    for (const w of current) {
      rx += (w.main.counters['rc.rx.bytes']?.sum ?? 0) + (w.main.counters['nc.rx.bytes']?.sum ?? 0);
      for (const r of Object.values(w.renderers)) longTasks += r.timers['longtask']?.n ?? 0;
    }
    segments.push({
      label,
      startedAt,
      seconds,
      loop: summarizeLoop(current),
      procs: summarizeProcs(current),
      rxBytesPerSec: seconds > 0 ? rx / seconds : 0,
      longTasks,
    });
    current = [];
  };
  for (const w of windows) {
    // Renderer events reach main up to a second late, so boundaries are ~1-2 s granular.
    const candidates = [...w.main.events, ...Object.values(w.renderers).flatMap((r) => r.events)]
      .filter(isSegmentBoundary)
      .sort((a, b) => a.t - b.t);
    // Several boundaries in one window: the window belongs to the last one. A repeat of
    // the current label (React StrictMode re-runs the tool effect in dev) continues it.
    const last = candidates[candidates.length - 1];
    if (last && segmentLabel(last) !== label) {
      flush();
      label = segmentLabel(last);
      startedAt = last.t;
    }
    current.push(w);
  }
  flush();
  return segments;
}
