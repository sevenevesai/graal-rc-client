import { describe, expect, it } from 'vitest';
import type { MetricsWindow } from '../../shared/perf/metrics';
import { parseCapture, summarize, type CaptureWindow } from '../../electron/perf/capture';
import { formatReport } from '../../electron/perf/capture-report';

const chat = { n: 10, sum: 5, max: 1, size: 400, h: [40, 10] };

function windowAt(t0: number, events: MetricsWindow['events'] = [], delayMax = 8): CaptureWindow {
  return {
    kind: 'window',
    main: {
      t0,
      t1: t0 + 1000,
      timers: { 'rc.pkt.SCHAT': chat },
      counters: { 'rc.rx.bytes': { n: 4, sum: 2048 } },
      gauges: {},
      events,
      eventsDropped: 0,
    },
    loop: { elu: 0.25, delayP50: 1, delayP99: 4, delayMax, cpuPct: 20, heapMb: 50, rssMb: 120 },
    procs: [{ label: 'main', pid: 1, cpuPct: 20, wakeups: 10, memMb: 120 }],
    renderers: {},
  };
}

const header = (source: 'app' | 'replay') => ({
  kind: 'header',
  version: 1,
  source,
  startedAt: 0,
  appVersion: '9.9.9',
  server: 'Test',
  platform: 'x',
});

const replayRun = (run: number, wallMs: number, cpuMs: number) => ({
  kind: 'replay-run',
  run,
  stream: 'rc',
  wallMs,
  cpuMs,
  frames: 5,
  bytes: 1000,
  metricsEnabled: true,
});

const toText = (lines: unknown[], tail = '') =>
  lines.map((l) => JSON.stringify(l)).join('\n') + tail;

describe('live capture', () => {
  const text = toText(
    [
      header('app'),
      windowAt(0),
      windowAt(1000, [{ t: 1500, name: 'mark', detail: 'lag here' }]),
      windowAt(2000),
      windowAt(3000, [], 150),
    ],
    '\n{"kind":"window","main":{"t0":4000',
  );
  const capture = parseCapture(text);
  const summary = summarize(capture);

  it('skips a truncated trailing line left by a crash', () => {
    expect(capture.windows).toHaveLength(4);
  });

  it('merges windows into one summary', () => {
    expect(summary.seconds).toBe(4);
    expect(summary.main.timers['rc.pkt.SCHAT'].n).toBe(40);
  });

  it('counts a window as stalled once the loop delay reaches 100 ms', () => {
    expect(summary.loop.stallWindows).toBe(1);
    expect(summary.loop.delayMax).toBe(150);
  });

  it('splits segments at marks', () => {
    expect(summary.segments).toHaveLength(2);
    expect(summary.segments[1]).toMatchObject({ label: 'mark: lag here', seconds: 3 });
  });

  it('reports a headline, the packet table and per-second rates', () => {
    const report = formatReport(summary, null, { top: 5 });
    expect(report).toContain('## Headline');
    expect(report).toContain('| SCHAT | 40 |');
    expect(report).toContain('| RC packets/s |  | 10.0 |');
  });

  it('prints zero deltas against itself', () => {
    expect(formatReport(summary, summary, { top: 5 })).toContain('| 0% |');
  });
});

describe('replay capture', () => {
  const report = formatReport(
    summarize(
      parseCapture(
        toText([
          header('replay'),
          windowAt(0),
          windowAt(1000),
          replayRun(0, 100, 90),
          replayRun(1, 120, 95),
        ]),
      ),
    ),
    null,
    { top: 5 },
  );

  it('normalises per run instead of per second', () => {
    expect(report).toContain('| RC packets per run |  | 10.0 |');
  });

  it('reports the median wall time', () => {
    expect(report).toContain('| wall ms (median) |  | 110.0 |');
  });
});
