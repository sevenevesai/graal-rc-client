import {
  app,
  ipcMain,
  shell,
  type IpcMain,
  type IpcMainInvokeEvent,
  type WebContents,
} from 'electron';
import * as fs from 'node:fs';
import type { Session } from 'node:inspector';
import * as os from 'node:os';
import path from 'node:path';
import {
  emptyWindow,
  mergeInto,
  metricNamesByKey,
  perfEnabled,
  perfEnd,
  perfEvent,
  perfNow,
  perfRecord,
  perfCount,
  setPerfEnabled,
  takeWindow,
  type MetricsWindow,
} from '../../shared/perf/metrics';
import { LoopSampler } from './node-sampler';
import { summarize, type CaptureHeader, type CaptureWindow, type ProcStat } from './capture';
import { formatReport } from './capture-report';
import { startCpuProfile, stopCpuProfile } from './cpu-recorder';
import { startFrameRecording, stopFrameRecording } from './frame-recorder';
import { log } from '../logger';
import type { PerfRecordingInfo, PerfState, PerfStopResult } from '../../shared/perf/state';

/**
 * Main-process side of performance measurement: wraps IPC and pushes, samples every
 * second, keeps a rolling in-memory history for the live /perf view, and records
 * captures to <userData>/perf/. Renderer windows ship their own metrics windows here.
 *
 * Env: GRAAL_PERF=1 records from launch; GRAAL_PERF_FRAMES=1 also records packet frames;
 * GRAAL_PERF_CPU=1 also records a main-process CPU profile.
 */

const SAMPLE_MS = 1000;
/**
 * Electron divides getAppMetrics' percentCPUUsage by the logical core count (a main process
 * at 99% of one core reads ~4% on 24 cores); scaling back makes 100 = one core everywhere.
 */
const LOGICAL_CORES = Math.max(1, os.cpus().length);
/** Windows kept for the live view (10 minutes). */
const HISTORY_WINDOWS = 600;

export interface RecordingOptions {
  frames: boolean;
  cpuProfile: boolean;
}

const loopSampler = new LoopSampler();
const history: CaptureWindow[] = [];
/** Renderer metrics received since the last sample, keyed by window label. */
const pendingRenderer = new Map<string, MetricsWindow>();
/** webContents id → label ('main', 'popup:<id>'). */
const rendererLabels = new Map<number, string>();
const instrumented = new Set<WebContents>();

let sampleTimer: ReturnType<typeof setInterval> | null = null;
let recording:
  | (PerfRecordingInfo & {
      stream: fs.WriteStream;
      enabledForRecording: boolean;
      profiler: Session | null;
    })
  | null = null;
let getServerName: () => string | null = () => null;
let restoreConsole: (() => void) | null = null;

const handleMetric = metricNamesByKey('ipc.handle');
const pushMetric = metricNamesByKey('ipc.push');

function perfFolder(): string {
  return path.join(app.getPath('userData'), 'perf');
}

export function getPerfState(): PerfState {
  const r = recording
    ? {
        path: recording.path,
        framesPath: recording.framesPath,
        cpuProfilePath: recording.cpuProfilePath,
        startedAt: recording.startedAt,
      }
    : null;
  return { enabled: perfEnabled(), recording: r, folder: perfFolder() };
}

type InvokeListener = Parameters<IpcMain['handle']>[1];

/**
 * Time every ipcMain.handle listener. Must run before any handler is registered;
 * handlers registered earlier stay untimed.
 */
export function instrumentIpcMain(ipc: IpcMain): void {
  const original = ipc.handle.bind(ipc);
  ipc.handle = (channel: string, listener: InvokeListener): void => {
    const metric = handleMetric(channel);
    original(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      const t0 = perfNow();
      try {
        return await listener(event, ...args);
      } finally {
        perfEnd(metric, t0);
      }
    });
  };
}

/** Count and time main → renderer pushes for a window, and attach the capture hotkeys. */
export function instrumentWebContents(wc: WebContents, label: string): void {
  const id = wc.id;
  rendererLabels.set(id, label);
  instrumented.add(wc);
  wc.once('destroyed', () => {
    rendererLabels.delete(id);
    instrumented.delete(wc);
  });

  const original = wc.send.bind(wc);
  wc.send = (channel: string, ...args: unknown[]): void => {
    const t0 = perfNow();
    original(channel, ...args);
    perfEnd(pushMetric(channel), t0);
  };

  if (label !== 'main') return;
  // Handled in main so they work whatever has focus inside the page (Monaco, dialogs).
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !input.control || !input.alt || input.shift || input.meta)
      return;
    const key = input.key.toLowerCase();
    if (key === 'p') {
      event.preventDefault();
      if (recording) stopRecording();
      else startRecording({ frames: false, cpuProfile: false });
    } else if (key === 'm' && perfEnabled()) {
      event.preventDefault();
      addMark('hotkey');
    }
  });
}

/** Count console output (and its synchronous cost) while metrics are on. */
function wrapConsole(): () => void {
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const originals = methods.map((m) => console[m]);
  methods.forEach((m, i) => {
    const original = originals[i];
    console[m] = (...args: unknown[]): void => {
      const t0 = performance.now();
      original.apply(console, args);
      perfRecord('log.console', performance.now() - t0);
      perfCount('log.lines');
    };
  });
  return () =>
    methods.forEach((m, i) => {
      console[m] = originals[i];
    });
}

export function setEnabled(on: boolean): void {
  if (on === perfEnabled()) return;
  if (!on) finishRecording();
  setPerfEnabled(on);
  if (on) {
    loopSampler.start();
    loopSampler.take();
    restoreConsole = wrapConsole();
    sampleTimer = setInterval(sample, SAMPLE_MS);
  } else {
    if (sampleTimer) clearInterval(sampleTimer);
    sampleTimer = null;
    loopSampler.stop();
    restoreConsole?.();
    restoreConsole = null;
    history.length = 0;
    pendingRenderer.clear();
  }
  broadcastState();
}

function sample(): void {
  const renderers: Record<string, MetricsWindow> = {};
  for (const [label, w] of pendingRenderer) renderers[label] = w;
  pendingRenderer.clear();

  const window: CaptureWindow = {
    kind: 'window',
    main: takeWindow(),
    loop: loopSampler.take(),
    procs: collectProcs(),
    renderers,
  };
  history.push(window);
  if (history.length > HISTORY_WINDOWS) history.shift();
  recording?.stream.write(JSON.stringify(window) + '\n');
}

function collectProcs(): ProcStat[] {
  const labelByPid = new Map<number, string>();
  for (const wc of instrumented) {
    if (wc.isDestroyed()) continue;
    const label = rendererLabels.get(wc.id) ?? 'other';
    labelByPid.set(wc.getOSProcessId(), label === 'main' ? 'renderer:main' : 'renderer:popup');
    const devtools = wc.devToolsWebContents;
    if (devtools && !devtools.isDestroyed()) labelByPid.set(devtools.getOSProcessId(), 'devtools');
  }
  return app.getAppMetrics().map((m) => ({
    label:
      m.type === 'Browser'
        ? 'main'
        : m.type === 'Tab'
          ? (labelByPid.get(m.pid) ?? 'renderer:other')
          : m.type === 'GPU'
            ? 'gpu'
            : m.type === 'Utility'
              ? `utility:${m.serviceName ?? m.name ?? 'unknown'}`
              : m.type.toLowerCase(),
    pid: m.pid,
    cpuPct: Math.round(m.cpu.percentCPUUsage * LOGICAL_CORES * 100) / 100,
    wakeups: m.cpu.idleWakeupsPerSecond,
    memMb: Math.round(m.memory.workingSetSize / 1024),
  }));
}

function broadcastState(): void {
  const state = getPerfState();
  for (const wc of instrumented) {
    if (!wc.isDestroyed()) wc.send('perf-state', state);
  }
}

export function startRecording(opts: RecordingOptions): PerfState {
  if (recording) return getPerfState();
  // Before enabling: a throw after setEnabled(true) would leave metrics on with no
  // recording to turn them off again.
  const folder = perfFolder();
  fs.mkdirSync(folder, { recursive: true });

  const enabledForRecording = !perfEnabled();
  setEnabled(true);
  const server = getServerName();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  const base = path.join(folder, `${stamp}-${sanitize(server ?? 'no-server')}`);
  const filePath = `${base}.jsonl`;
  const framesPath = opts.frames ? `${base}.frames` : null;
  const profiler = opts.cpuProfile ? startCpuProfile() : null;
  const cpuProfilePath = profiler ? `${base}.cpuprofile` : null;

  const header: CaptureHeader = {
    kind: 'header',
    version: 1,
    source: 'app',
    startedAt: Date.now(),
    appVersion: app.getVersion(),
    server,
    platform: `${process.platform} ${os.release()}`,
    notes: {
      packaged: app.isPackaged,
      frames: opts.frames,
      cpuProfile: profiler !== null,
      ...(profiler ? { cpuProfileStartedAt: profiler.startedAt } : {}),
    },
  };
  const stream = fs.createWriteStream(filePath);
  stream.on('error', (err) => {
    log(`[Perf] Capture write failed, stopping: ${err.message}`);
    stopRecording();
  });
  stream.write(JSON.stringify(header) + '\n');
  if (framesPath)
    startFrameRecording(framesPath, { server: server ?? '', appVersion: app.getVersion() });

  // Start the first recorded window now rather than mid-way through the current one.
  takeWindow();
  recording = {
    path: filePath,
    framesPath,
    cpuProfilePath,
    startedAt: header.startedAt,
    stream,
    enabledForRecording,
    profiler: profiler?.session ?? null,
  };
  perfEvent('mark', 'recording started');
  log(
    `[Perf] Recording to ${filePath}${framesPath ? ' (with packet frames)' : ''}${cpuProfilePath ? ' (with CPU profile)' : ''}`,
  );
  broadcastState();
  return getPerfState();
}

export function stopRecording(): PerfStopResult | null {
  const done = finishRecording();
  if (!done) return null;
  if (done.enabledForRecording) setEnabled(false);
  else broadcastState();
  return done.result;
}

/** Flush the partial window, close the files, and leave the enabled state alone. */
function finishRecording(): { result: PerfStopResult; enabledForRecording: boolean } | null {
  if (!recording) return null;
  sample();
  const r = recording;
  recording = null;
  r.stream.end();
  const framesBytes = r.framesPath ? stopFrameRecording().bytes : 0;
  const cpuProfilePath =
    r.profiler && r.cpuProfilePath && stopCpuProfile(r.profiler, r.cpuProfilePath)
      ? r.cpuProfilePath
      : null;
  const result: PerfStopResult = {
    path: r.path,
    framesPath: r.framesPath,
    cpuProfilePath,
    framesBytes,
    seconds: Math.round((Date.now() - r.startedAt) / 1000),
  };
  log(`[Perf] Recording stopped after ${result.seconds}s: ${r.path}`);
  return { result, enabledForRecording: r.enabledForRecording };
}

export function addMark(label: string): void {
  perfEvent('mark', label.slice(0, 200));
}

/** Markdown report of the last `seconds` of live history (metrics must be enabled). */
export function liveReport(seconds: number, top = 10): string {
  if (!perfEnabled())
    return 'Performance metrics are off. Enable them first (Settings → Diagnostics, or rc_perf action "enable").';
  const windows = history.slice(-Math.max(1, Math.round((seconds * 1000) / SAMPLE_MS)));
  if (!windows.length) return 'No samples yet; metrics were enabled less than a second ago.';
  const header: CaptureHeader = {
    kind: 'header',
    version: 1,
    source: 'app',
    startedAt: windows[0].main.t0,
    appVersion: app.getVersion(),
    server: getServerName(),
    platform: `${process.platform} ${os.release()}`,
    notes: { live: true, packaged: app.isPackaged },
  };
  return formatReport(summarize({ header, windows, runs: [] }), null, { top });
}

export async function openPerfFolder(): Promise<void> {
  fs.mkdirSync(perfFolder(), { recursive: true });
  const error = await shell.openPath(perfFolder());
  if (error) throw new Error(error);
}

function sanitize(s: string): string {
  return s.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60) || 'server';
}

export function initPerfSession(opts: { getServerName: () => string | null }): void {
  getServerName = opts.getServerName;

  ipcMain.on('perf-renderer-window', (event, w: MetricsWindow) => {
    if (!perfEnabled() || !w || typeof w !== 'object') return;
    const label = rendererLabels.get(event.sender.id) ?? `other:${event.sender.id}`;
    const pending = pendingRenderer.get(label);
    try {
      pendingRenderer.set(label, pending ? mergeInto(pending, w) : mergeInto(emptyWindow(), w));
    } catch (e) {
      // A malformed window would otherwise be an uncaught exception in main.
      log(`[Perf] Dropped malformed metrics window from ${label}: ${e}`);
    }
  });

  // Not 'before-quit': main.ts cancels that one while a popup window is closing.
  app.on('will-quit', () => {
    stopRecording();
  });

  if (process.env.GRAAL_PERF === '1') {
    startRecording({
      frames: process.env.GRAAL_PERF_FRAMES === '1',
      cpuProfile: process.env.GRAAL_PERF_CPU === '1',
    });
  }
}
