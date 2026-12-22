import {
  mergeTimers,
  quantile,
  type MetricsWindow,
  type TimerStat,
} from '../../shared/perf/metrics';
import { STALL_MS, type CaptureSummary, type ReplayRun } from './capture';

export interface ReportOptions {
  /** Rows per table. */
  top: number;
}

interface TimerGroup {
  title: string;
  prefix: string;
  source: 'main' | 'renderer';
  sort: 'total' | 'p95';
}

const TIMER_GROUPS: readonly TimerGroup[] = [
  {
    title: 'RC packet handling (decode + dispatch + listeners, per packet type)',
    prefix: 'rc.pkt.',
    source: 'main',
    sort: 'total',
  },
  { title: 'NC packet handling', prefix: 'nc.pkt.', source: 'main', sort: 'total' },
  {
    title: 'Socket chunk processing (all synchronous work per TCP read)',
    prefix: 'net.',
    source: 'main',
    sort: 'total',
  },
  {
    title: 'IPC handlers in main (request latency incl. server round-trips)',
    prefix: 'ipc.handle.',
    source: 'main',
    sort: 'p95',
  },
  {
    title: 'Main → renderer pushes (send cost in main)',
    prefix: 'ipc.push.',
    source: 'main',
    sort: 'total',
  },
  {
    title: 'Renderer IPC round-trips (invoke → result)',
    prefix: 'ipc.invoke.',
    source: 'renderer',
    sort: 'p95',
  },
  {
    title: 'Renderer push listeners (synchronous handler time)',
    prefix: 'ipc.on.',
    source: 'renderer',
    sort: 'total',
  },
  {
    title: 'React commits (Profiler actualDuration)',
    prefix: 'react.',
    source: 'renderer',
    sort: 'total',
  },
  {
    title: 'Renderer input latency (event → next paint)',
    prefix: 'input.',
    source: 'renderer',
    sort: 'p95',
  },
];

export function formatReport(
  cur: CaptureSummary,
  base: CaptureSummary | null,
  opts: ReportOptions,
): string {
  const out: string[] = [];
  const h = cur.header;
  out.push(`# Perf report: ${h.source} capture, ${h.server ?? 'no server'}, v${h.appVersion}`);
  out.push('');
  out.push(
    `Started ${new Date(h.startedAt).toISOString()}, ${fmt(cur.seconds, 0)} s over ${cur.windowCount} windows.` +
      (base
        ? ` Baseline: ${base.header.server ?? 'no server'} v${base.header.appVersion}, ${fmt(base.seconds, 0)} s.`
        : ''),
  );
  if (h.notes && Object.keys(h.notes).length) {
    out.push('');
    out.push(
      Object.entries(h.notes)
        .map(([k, v]) => `${k}=${v}`)
        .join(', '),
    );
  }
  const devtools = cur.procs['devtools'];
  if (devtools) {
    out.push('');
    out.push(
      `> DevTools was open in ${devtools.windows} of ${cur.windowCount} windows (${fmt(devtools.cpuMean, 1)}% CPU mean); ` +
        'it adds renderer and GPU load, so compare against captures taken the same way.',
    );
  }
  out.push('');

  if (cur.runs.length) out.push(...formatRuns(cur, base), '');
  out.push(...formatHeadline(cur, base), '');
  if (cur.segments.length > 1) out.push(...formatSegments(cur), '');

  for (const g of TIMER_GROUPS) {
    const rows = formatTimerGroup(cur, base, g, opts.top);
    if (rows.length) out.push(`## ${g.title}`, '', ...rows, '');
  }
  const other = formatOtherTimers(cur, base, opts.top);
  if (other.length) out.push('## Other timers', '', ...other, '');
  const counters = formatCounters(cur, base, opts.top);
  if (counters.length) out.push('## Counters and gauges', '', ...counters, '');
  const slow = formatSlowEvents(cur, opts.top);
  if (slow.length) out.push(`## Slowest individual operations (≥ 50 ms)`, '', ...slow, '');
  return out.join('\n');
}

function formatRuns(cur: CaptureSummary, base: CaptureSummary | null): string[] {
  const stats = (runs: readonly ReplayRun[]) => ({
    wall: median(runs.map((r) => r.wallMs)),
    wallMin: Math.min(...runs.map((r) => r.wallMs)),
    cpu: median(runs.map((r) => r.cpuMs)),
    frames: runs[0]?.frames ?? 0,
    mb: (runs[0]?.bytes ?? 0) / 1048576,
  });
  const rows = ['## Replay runs', ''];
  for (const stream of ['rc', 'nc'] as const) {
    const curRuns = cur.runs.filter((r) => r.stream === stream);
    if (!curRuns.length) continue;
    const c = stats(curRuns);
    const baseRuns = base?.runs.filter((r) => r.stream === stream) ?? [];
    const b = baseRuns.length ? stats(baseRuns) : null;
    rows.push(
      `**${stream.toUpperCase()}**: ${curRuns.length} measured run(s), ${c.frames} frames, ${fmt(c.mb, 1)} MB decrypted, ` +
        `metrics ${curRuns[0].metricsEnabled ? 'on' : 'off'}.`,
      '',
      '| | baseline | current | Δ |',
      '|---|---:|---:|---:|',
      cmpRow('wall ms (median)', b?.wall, c.wall, 1),
      cmpRow('wall ms (best)', b?.wallMin, c.wallMin, 1),
      cmpRow('CPU ms (median)', b?.cpu, c.cpu, 1),
      '',
    );
  }
  return rows;
}

function formatHeadline(cur: CaptureSummary, base: CaptureSummary | null): string[] {
  const replay = cur.runs.length > 0;
  // Live captures normalize per second (per minute for rare events); replays per run,
  // because a faster build finishes sooner and per-second rates would hide the gain.
  const often = replay ? 'per run' : '/s';
  const rare = replay ? 'per run' : '/min';
  const rareRate = (x: number, s: CaptureSummary): number =>
    replay ? rate(x, s) : rate(x, s) * 60;
  const sep = (u: string): string => (u.startsWith('/') ? u : ` ${u}`);
  const hasRenderer = (s: CaptureSummary): boolean => Object.keys(s.renderer.timers).length > 0;
  const pairs: Array<[string, (s: CaptureSummary) => number | undefined, number]> = [
    [
      'main loop utilization %',
      (s) => (s.loop.eluMean === null ? undefined : s.loop.eluMean * 100),
      1,
    ],
    ['main loop delay p99 (mean of windows) ms', (s) => s.loop.delayP99Mean, 1],
    ['main loop worst delay ms', (s) => s.loop.delayMax, 0],
    [
      `main stall windows (≥ ${STALL_MS} ms)${sep(rare)}`,
      (s) => rareRate(s.loop.stallWindows, s),
      2,
    ],
    ['main process CPU % (mean)', (s) => s.procs['main']?.cpuMean ?? s.loop.cpuPctMean, 1],
    ['main renderer CPU % (mean)', (s) => s.procs['renderer:main']?.cpuMean, 1],
    ['GPU process CPU % (mean)', (s) => s.procs['gpu']?.cpuMean, 1],
    ['main heap MB (max)', (s) => s.loop.heapMbMax, 0],
    ['main renderer memory MB (max)', (s) => s.procs['renderer:main']?.memMbMax, 0],
    [`socket processing ms${sep(often)}`, (s) => rate(sumPrefix(s.main, 'net.', 'sum'), s), 1],
    [`RC decipher ms${sep(often)}`, (s) => rate(s.main.timers['rc.decipher']?.sum ?? 0, s), 1],
    [`RC packet handling ms${sep(often)}`, (s) => rate(sumPrefix(s.main, 'rc.pkt.', 'sum'), s), 1],
    [`NC packet handling ms${sep(often)}`, (s) => rate(sumPrefix(s.main, 'nc.pkt.', 'sum'), s), 1],
    [`RC packets${sep(often)}`, (s) => rate(sumPrefix(s.main, 'rc.pkt.', 'n'), s), 1],
    [`RC rx KB${sep(often)}`, (s) => rate(s.main.counters['rc.rx.bytes']?.sum ?? 0, s) / 1024, 1],
    [`main → renderer pushes${sep(often)}`, (s) => rate(sumPrefix(s.main, 'ipc.push.', 'n'), s), 1],
    [`log lines${sep(often)}`, (s) => rate(s.main.counters['log.lines']?.n ?? 0, s), 1],
    [
      `renderer long tasks${sep(rare)}`,
      (s) => (hasRenderer(s) ? rareRate(s.renderer.timers['longtask']?.n ?? 0, s) : undefined),
      2,
    ],
    [
      `renderer long-task ms${sep(rare)}`,
      (s) => (hasRenderer(s) ? rareRate(s.renderer.timers['longtask']?.sum ?? 0, s) : undefined),
      0,
    ],
    ['renderer input latency p95 ms (≥ 16 ms events)', (s) => inputP95(s.renderer), 0],
  ];
  const rows = ['## Headline', '', '| metric | baseline | current | Δ |', '|---|---:|---:|---:|'];
  if (base && base.runs.length > 0 !== replay) {
    rows.unshift(
      '> Baseline and current are different capture kinds (live vs replay); deltas are not comparable.',
      '',
    );
  }
  for (const [label, get, digits] of pairs) {
    const c = get(cur);
    if (c === undefined && (!base || get(base) === undefined)) continue;
    rows.push(cmpRow(label, base ? get(base) : undefined, c, digits));
  }
  return rows;
}

function formatSegments(cur: CaptureSummary): string[] {
  const rows = [
    '## Segments (split at session events and marks)',
    '',
    '| segment | s | loop util % | worst delay ms | main CPU % | renderer CPU % | rx KB/s | long tasks |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const s of cur.segments) {
    rows.push(
      `| ${escapeCell(s.label)} | ${fmt(s.seconds, 0)} | ${s.loop.eluMean === null ? 'n/a' : fmt(s.loop.eluMean * 100, 1)} | ${fmt(s.loop.delayMax, 0)} | ` +
        `${fmt(s.procs['main']?.cpuMean ?? s.loop.cpuPctMean, 1)} | ${fmtOpt(s.procs['renderer:main']?.cpuMean, 1)} | ` +
        `${fmt(s.rxBytesPerSec / 1024, 1)} | ${s.longTasks} |`,
    );
  }
  return rows;
}

function formatTimerGroup(
  cur: CaptureSummary,
  base: CaptureSummary | null,
  g: TimerGroup,
  top: number,
): string[] {
  const curW = g.source === 'main' ? cur.main : cur.renderer;
  const baseW = base ? (g.source === 'main' ? base.main : base.renderer) : null;
  const names = Object.keys(curW.timers).filter((n) => n.startsWith(g.prefix));
  if (!names.length) return [];
  const key = (t: TimerStat): number => (g.sort === 'p95' ? quantile(t, 0.95) : t.sum);
  names.sort((a, b) => key(curW.timers[b]) - key(curW.timers[a]));
  return timerTable(names.slice(0, top), g.prefix, curW, baseW, cur, base, names.length - top);
}

function formatOtherTimers(
  cur: CaptureSummary,
  base: CaptureSummary | null,
  top: number,
): string[] {
  const grouped = (n: string): boolean =>
    TIMER_GROUPS.some((g) => n.startsWith(g.prefix)) || n === 'longtask';
  const rows: string[] = [];
  for (const source of ['main', 'renderer'] as const) {
    const curW = source === 'main' ? cur.main : cur.renderer;
    const baseW = base ? (source === 'main' ? base.main : base.renderer) : null;
    const names = Object.keys(curW.timers).filter((n) => !grouped(n));
    if (!names.length) continue;
    names.sort((a, b) => curW.timers[b].sum - curW.timers[a].sum);
    rows.push(
      `**${source}**`,
      '',
      ...timerTable(names.slice(0, top), '', curW, baseW, cur, base, names.length - top),
      '',
    );
  }
  return rows;
}

function timerTable(
  names: readonly string[],
  prefix: string,
  curW: MetricsWindow,
  baseW: MetricsWindow | null,
  cur: CaptureSummary,
  base: CaptureSummary | null,
  hidden: number,
): string[] {
  const rows = base
    ? [
        `| name | n/${unit(cur)} | ms/${unit(cur)} base → cur | Δ | p95 ms base → cur | Δ | max ms |`,
        '|---|---:|---:|---:|---:|---:|---:|',
      ]
    : [
        `| name | n | n/${unit(cur)} | total ms | ms/${unit(cur)} | mean | p50 | p95 | max | KB |`,
        '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
      ];
  for (const name of names) {
    const t = curW.timers[name];
    const label = escapeCell(name.slice(prefix.length) || name);
    if (base && baseW) {
      const b = baseW.timers[name];
      const msps = rate(t.sum, cur),
        bMsps = b ? rate(b.sum, base) : undefined;
      const p95 = quantile(t, 0.95),
        bP95 = b ? quantile(b, 0.95) : undefined;
      rows.push(
        `| ${label} | ${fmt(rate(t.n, cur), 2)} | ${fmtOpt(bMsps, 2)} → ${fmt(msps, 2)} | ${delta(bMsps, msps)} | ` +
          `${fmtOpt(bP95, 2)} → ${fmt(p95, 2)} | ${delta(bP95, p95)} | ${fmt(t.max, 1)} |`,
      );
    } else {
      rows.push(
        `| ${label} | ${t.n} | ${fmt(rate(t.n, cur), 2)} | ${fmt(t.sum, 1)} | ${fmt(rate(t.sum, cur), 2)} | ` +
          `${fmt(t.sum / t.n, 3)} | ${fmt(quantile(t, 0.5), 3)} | ${fmt(quantile(t, 0.95), 3)} | ${fmt(t.max, 1)} | ${t.size ? fmt(t.size / 1024, 0) : ''} |`,
      );
    }
  }
  if (hidden > 0) rows.push('', `…${hidden} more (raise --top).`);
  return rows;
}

function formatCounters(cur: CaptureSummary, base: CaptureSummary | null, top: number): string[] {
  const rows: string[] = [];
  for (const source of ['main', 'renderer'] as const) {
    const curW = source === 'main' ? cur.main : cur.renderer;
    const baseW = base ? (source === 'main' ? base.main : base.renderer) : null;
    const names = Object.keys(curW.counters)
      .sort((a, b) => curW.counters[b].sum - curW.counters[a].sum)
      .slice(0, top);
    const gauges = Object.keys(curW.gauges).sort();
    if (!names.length && !gauges.length) continue;
    rows.push(
      `**${source}**`,
      '',
      `| name | count | sum | sum/${unit(cur)} | baseline sum/${unit(cur)} |`,
      '|---|---:|---:|---:|---:|',
    );
    for (const n of names) {
      const c = curW.counters[n];
      const b = baseW?.counters[n];
      rows.push(
        `| ${escapeCell(n)} | ${c.n} | ${fmt(c.sum, 0)} | ${fmt(rate(c.sum, cur), 1)} | ${b && base ? fmt(rate(b.sum, base), 1) : ''} |`,
      );
    }
    for (const n of gauges) {
      const g = curW.gauges[n];
      const b = baseW?.gauges[n];
      rows.push(
        `| ${escapeCell(n)} (gauge max) | | ${fmt(g.max, 0)} | | ${b ? fmt(b.max, 0) : ''} |`,
      );
    }
    rows.push('');
  }
  return rows;
}

function formatSlowEvents(cur: CaptureSummary, top: number): string[] {
  const all = [
    ...cur.main.events.map((e) => ({ ...e, src: 'main' })),
    ...cur.renderer.events.map((e) => ({ ...e, src: 'renderer' })),
  ]
    .filter((e) => e.ms !== undefined)
    .sort((a, b) => (b.ms ?? 0) - (a.ms ?? 0))
    .slice(0, top);
  if (!all.length) return [];
  const t0 = cur.header.startedAt;
  const rows = ['| at s | where | name | ms | detail |', '|---:|---|---|---:|---|'];
  for (const e of all) {
    rows.push(
      `| ${fmt((e.t - t0) / 1000, 1)} | ${e.src} | ${escapeCell(e.name)} | ${fmt(e.ms ?? 0, 1)} | ${escapeCell(e.detail ?? '')} |`,
    );
  }
  const dropped = cur.main.eventsDropped + cur.renderer.eventsDropped;
  if (dropped) rows.push('', `${dropped} event(s) dropped by the per-window cap.`);
  return rows;
}

function sumPrefix(w: MetricsWindow, prefix: string, field: 'n' | 'sum'): number {
  let total = 0;
  for (const [name, t] of Object.entries(w.timers)) if (name.startsWith(prefix)) total += t[field];
  return total;
}

function inputP95(w: MetricsWindow): number | undefined {
  let merged: TimerStat | null = null;
  for (const [name, t] of Object.entries(w.timers)) {
    if (name.startsWith('input.')) merged = merged ? mergeTimers(merged, t) : t;
  }
  return merged ? quantile(merged, 0.95) : undefined;
}

/** Per second for live captures, per measured run for replays. */
function rate(x: number, s: CaptureSummary): number {
  if (s.runs.length) return x / new Set(s.runs.map((r) => r.run)).size;
  return s.seconds > 0 ? x / s.seconds : 0;
}

function unit(s: CaptureSummary): string {
  return s.runs.length ? 'run' : 's';
}

function median(xs: readonly number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function cmpRow(
  label: string,
  b: number | undefined,
  c: number | undefined,
  digits: number,
): string {
  return `| ${label} | ${fmtOpt(b, digits)} | ${fmtOpt(c, digits)} | ${delta(b, c)} |`;
}

function delta(b: number | undefined, c: number | undefined): string {
  if (b === undefined || c === undefined) return '';
  if (b === 0) return c === 0 ? '0%' : 'new';
  const pct = ((c - b) / Math.abs(b)) * 100;
  return `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`;
}

function fmt(x: number, digits: number): string {
  return Number.isFinite(x) ? x.toFixed(digits) : '–';
}

function fmtOpt(x: number | undefined, digits: number): string {
  return x === undefined ? '' : fmt(x, digits);
}

function escapeCell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
