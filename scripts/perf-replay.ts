/**
 * Replay a recorded packet-frames file through the real RC/NC client pipeline
 * (socket → codec → framing → dispatch) and measure it. Deterministic input, so two
 * builds can be compared without a live server's noise.
 *
 *   npx tsx scripts/perf-replay.ts <capture.frames> [options]
 *
 *   --runs N         measured runs (default 5)
 *   --warmup N       unmeasured runs first, for JIT warm-up (default 1)
 *   --speed max|X    max = write everything at once (default); X = recorded timing / X
 *   --streams rc,nc  which recorded streams to replay (default: all present)
 *   --metrics on|off per-packet metrics during measured runs (default on; off measures
 *                    the instrumentation's own overhead by comparison)
 *   --verbose        keep client console output (default: counted, not printed)
 *   --out FILE       capture output (default: <frames>.replay-<time>.jsonl)
 *   --baseline FILE  compare against an earlier replay capture in the printed report
 *
 * Covers the client library only; main.ts listeners, IPC and the renderer are measured
 * by in-app captures (Settings → Diagnostics).
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import {
  readFramesFile,
  type FrameStream,
  type RecordedFrame,
} from '../electron/perf/frame-recorder';
import { replayStream } from '../electron/perf/replay';
import { perfCount, setPerfEnabled, takeWindow } from '../shared/perf/metrics';
import { LoopSampler } from '../electron/perf/node-sampler';
import { formatReport } from '../electron/perf/capture-report';
import {
  parseCapture,
  summarize,
  type CaptureHeader,
  type CaptureLine,
  type CaptureWindow,
  type ReplayRun,
} from '../electron/perf/capture';

interface Options {
  framesPath: string;
  runs: number;
  warmup: number;
  speed: number;
  streams: FrameStream[] | null;
  metrics: boolean;
  verbose: boolean;
  out: string | null;
  baseline: string | null;
}

function parseArgs(argv: readonly string[]): Options {
  const opts: Options = {
    framesPath: '',
    runs: 5,
    warmup: 1,
    speed: Infinity,
    streams: null,
    metrics: true,
    verbose: false,
    out: null,
    baseline: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--runs') opts.runs = positiveInt(next(), a);
    else if (a === '--warmup') opts.warmup = Math.max(0, Number.parseInt(next(), 10) || 0);
    else if (a === '--speed') {
      const v = next();
      opts.speed = v === 'max' ? Infinity : Number(v);
      if (!(opts.speed > 0)) throw new Error('--speed must be "max" or a positive number');
    } else if (a === '--streams')
      opts.streams = next()
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is FrameStream => s === 'rc' || s === 'nc');
    else if (a === '--metrics') opts.metrics = next() !== 'off';
    else if (a === '--verbose') opts.verbose = true;
    else if (a === '--out') opts.out = next();
    else if (a === '--baseline') opts.baseline = next();
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.framesPath = a;
  }
  if (!opts.framesPath)
    throw new Error(
      'usage: npx tsx scripts/perf-replay.ts <capture.frames> [--runs N] [--speed max|X] ...',
    );
  return opts;
}

function positiveInt(v: string, flag: string): number {
  const n = Number.parseInt(v, 10);
  if (!(n > 0)) throw new Error(`${flag} must be a positive integer`);
  return n;
}

interface MutedConsole {
  restore: () => void;
  /** Print progress through the real console while client output stays muted. */
  print: (msg: string) => void;
  errors: string[];
}

/** Count client console output instead of printing it; terminal I/O would dominate the timing. */
function muteConsole(): MutedConsole {
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const originals = methods.map((m) => console[m]);
  const errors: string[] = [];
  methods.forEach((m) => {
    console[m] = (...args: unknown[]): void => {
      perfCount('log.lines');
      if (m === 'error' && errors.length < 5) errors.push(args.map(String).join(' ').slice(0, 300));
    };
  });
  return {
    restore: () =>
      methods.forEach((m, i) => {
        console[m] = originals[i];
      }),
    print: (msg) => originals[0].call(console, msg),
    errors,
  };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const { header: framesHeader, frames } = readFramesFile(opts.framesPath);
  const byStream: Record<FrameStream, RecordedFrame[]> = {
    rc: frames.filter((f) => f.stream === 'rc'),
    nc: frames.filter((f) => f.stream === 'nc'),
  };
  const streams = (opts.streams ?? ['rc', 'nc']).filter((s) => byStream[s].length > 0);
  if (!streams.length) throw new Error('no frames to replay for the selected streams');

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outPath = opts.out ?? `${opts.framesPath.replace(/\.frames$/, '')}.replay-${stamp}.jsonl`;
  const lines: CaptureLine[] = [];
  const header: CaptureHeader = {
    kind: 'header',
    version: 1,
    source: 'replay',
    startedAt: Date.now(),
    appVersion: process.env.npm_package_version ?? readPackageVersion(),
    server: framesHeader.server || null,
    platform: `${process.platform} ${os.release()} node ${process.versions.node}`,
    notes: {
      frames: opts.framesPath,
      recordedWith: framesHeader.appVersion,
      speed: Number.isFinite(opts.speed) ? opts.speed : 'max',
      runs: opts.runs,
      warmup: opts.warmup,
      streams: streams.join('+'),
      metrics: opts.metrics,
    },
  };
  lines.push(header);
  console.log(
    `Replaying ${streams.map((s) => `${s}: ${byStream[s].length} frames`).join(', ')} ` +
      `(${opts.warmup} warm-up + ${opts.runs} measured, speed ${Number.isFinite(opts.speed) ? opts.speed : 'max'})`,
  );

  const sampler = new LoopSampler();
  const window = (): CaptureWindow => ({
    kind: 'window',
    main: takeWindow(),
    loop: sampler.take(),
    procs: [],
    renderers: {},
  });
  const muted = opts.verbose ? null : muteConsole();
  const print = muted ? muted.print : (msg: string) => console.log(msg);
  try {
    for (let run = 0; run < opts.warmup + opts.runs; run++) {
      const measured = run >= opts.warmup;
      setPerfEnabled(measured && opts.metrics);
      sampler.start();
      sampler.take();
      const tick = measured ? setInterval(() => lines.push(window()), 1000) : null;
      for (const stream of streams) {
        const r = await replayStream(stream, byStream[stream], opts.speed);
        if (!measured) continue;
        const rec: ReplayRun = {
          kind: 'replay-run',
          run: run - opts.warmup,
          stream,
          ...r,
          metricsEnabled: opts.metrics,
        };
        lines.push(rec);
        print(
          `run ${rec.run + 1}/${opts.runs} ${stream}: wall ${r.wallMs.toFixed(1)} ms, cpu ${r.cpuMs.toFixed(1)} ms`,
        );
      }
      if (tick) clearInterval(tick);
      if (measured) lines.push(window());
      sampler.stop();
    }
  } finally {
    muted?.restore();
    setPerfEnabled(false);
  }
  if (muted?.errors.length) {
    console.log(`\nClient logged errors during replay (first ${muted.errors.length}):`);
    for (const e of muted.errors) console.log(`  ${e}`);
  }

  fs.writeFileSync(outPath, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const capture = parseCapture(fs.readFileSync(outPath, 'utf8'));
  const baseline = opts.baseline
    ? summarize(parseCapture(fs.readFileSync(opts.baseline, 'utf8')))
    : null;
  console.log('\n' + formatReport(summarize(capture), baseline, { top: 12 }));
  console.log(`\nCapture written to ${outPath}`);
}

function readPackageVersion(): string {
  try {
    return (
      (
        JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
          version?: string;
        }
      ).version ?? 'unknown'
    );
  } catch {
    return 'unknown';
  }
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    process.exit(1);
  },
);
