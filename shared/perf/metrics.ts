/**
 * In-process performance metrics: timers, counters, gauges and discrete events,
 * aggregated into windows that a sampler takes (and resets) once per second.
 *
 * Runs unchanged in the main process, the preload, the renderer and Node scripts;
 * each context holds its own registry. While disabled every entry point is a single
 * boolean check, so instrumentation stays in hot paths permanently.
 *
 * Timer samples go into a fixed log-scale histogram (4 buckets per doubling, ~19%
 * resolution) so percentiles can be merged across windows and across captures.
 */

const BUCKETS = 128;
const BUCKETS_PER_OCTAVE = 4;
const MIN_MS = 0.001;
/** Timer samples at or above this duration are also kept as discrete events. */
const SLOW_MS = 50;
/** Slow-sample events per window; a burst of them must not crowd out explicit events. */
const MAX_SLOW_EVENTS_PER_WINDOW = 200;
/** Explicit perfEvent() calls per window (session lifecycle, marks, tool switches). */
const MAX_EXPLICIT_EVENTS_PER_WINDOW = 1000;

export interface TimerStat {
  /** Samples. */
  n: number;
  /** Total milliseconds. */
  sum: number;
  max: number;
  /** Optional payload bytes attributed to the samples (e.g. packet sizes). */
  size: number;
  /** Sparse histogram, flattened as [bucket, count, bucket, count, ...]. */
  h: number[];
}

export interface CounterStat {
  /** Increments. */
  n: number;
  /** Sum of amounts (equals n for plain counts). */
  sum: number;
}

export interface GaugeStat {
  max: number;
  last: number;
}

export interface PerfEvent {
  /** Epoch milliseconds. */
  t: number;
  name: string;
  ms?: number;
  detail?: string;
}

export interface MetricsWindow {
  /** Epoch milliseconds covered by this window. */
  t0: number;
  t1: number;
  timers: Record<string, TimerStat>;
  counters: Record<string, CounterStat>;
  gauges: Record<string, GaugeStat>;
  events: PerfEvent[];
  eventsDropped: number;
}

interface TimerAcc {
  n: number;
  sum: number;
  max: number;
  size: number;
  hist: Uint32Array;
}

let enabled = false;
let windowStart = Date.now();
const timers = new Map<string, TimerAcc>();
const counters = new Map<string, CounterStat>();
const gauges = new Map<string, GaugeStat>();
let events: PerfEvent[] = [];
let slowEvents = 0;
let explicitEvents = 0;
let eventsDropped = 0;

export function perfEnabled(): boolean {
  return enabled;
}

/** Turning metrics on starts a fresh window; turning them off discards pending data. */
export function setPerfEnabled(on: boolean): void {
  if (on === enabled) return;
  enabled = on;
  clearRegistry();
}

function clearRegistry(): void {
  timers.clear();
  counters.clear();
  gauges.clear();
  resetEvents();
  windowStart = Date.now();
}

function resetEvents(): void {
  events = [];
  slowEvents = 0;
  explicitEvents = 0;
  eventsDropped = 0;
}

/** Start mark for {@link perfEnd}. Returns 0 while disabled so the matching end is a no-op. */
export function perfNow(): number {
  return enabled ? performance.now() : 0;
}

/** Record the time elapsed since a {@link perfNow} mark. */
export function perfEnd(name: string, t0: number, size = 0): void {
  if (!enabled || t0 === 0) return;
  recordTimer(name, performance.now() - t0, size, undefined);
}

/** Record an externally measured duration. */
export function perfRecord(name: string, ms: number, size = 0): void {
  if (!enabled) return;
  recordTimer(name, ms, size, undefined);
}

/**
 * Time a coarse operation (connect, sync pass). Unlike {@link perfEnd}, the detail
 * string is attached to the slow-event entry, so it identifies which call was slow.
 */
export function perfSpan(name: string, detail?: string): () => void {
  if (!enabled) return noop;
  const t0 = performance.now();
  return () => {
    if (enabled) recordTimer(name, performance.now() - t0, 0, detail);
  };
}

function noop(): void {
  /* metrics disabled */
}

export function perfCount(name: string, amount = 1): void {
  if (!enabled) return;
  const c = counters.get(name);
  if (c) {
    c.n++;
    c.sum += amount;
  } else {
    counters.set(name, { n: 1, sum: amount });
  }
}

/** Track a level (queue depth, buffer size); the window keeps its max and last value. */
export function perfGauge(name: string, value: number): void {
  if (!enabled) return;
  const g = gauges.get(name);
  if (g) {
    if (value > g.max) g.max = value;
    g.last = value;
  } else {
    gauges.set(name, { max: value, last: value });
  }
}

/** Discrete occurrence worth seeing on a timeline (connect, login, user mark). */
export function perfEvent(name: string, detail?: string, ms?: number): void {
  if (!enabled) return;
  if (explicitEvents++ < MAX_EXPLICIT_EVENTS_PER_WINDOW)
    events.push({ t: Date.now(), name, ms, detail });
  else eventsDropped++;
}

function recordTimer(name: string, ms: number, size: number, detail: string | undefined): void {
  let acc = timers.get(name);
  if (!acc) {
    acc = { n: 0, sum: 0, max: 0, size: 0, hist: new Uint32Array(BUCKETS) };
    timers.set(name, acc);
  }
  acc.n++;
  acc.sum += ms;
  acc.size += size;
  if (ms > acc.max) acc.max = ms;
  acc.hist[bucketOf(ms)]++;
  if (ms >= SLOW_MS) {
    if (slowEvents++ < MAX_SLOW_EVENTS_PER_WINDOW)
      events.push({ t: Date.now(), name, ms: round3(ms), detail });
    else eventsDropped++;
  }
}

/** Return everything recorded since the previous call and start a new window. */
export function takeWindow(): MetricsWindow {
  const now = Date.now();
  const w: MetricsWindow = {
    t0: windowStart,
    t1: now,
    timers: {},
    counters: {},
    gauges: {},
    events,
    eventsDropped,
  };
  for (const [name, acc] of timers) {
    if (acc.n === 0) continue;
    const h: number[] = [];
    for (let i = 0; i < BUCKETS; i++) {
      if (acc.hist[i] !== 0) h.push(i, acc.hist[i]);
    }
    w.timers[name] = { n: acc.n, sum: round3(acc.sum), max: round3(acc.max), size: acc.size, h };
    acc.n = 0;
    acc.sum = 0;
    acc.max = 0;
    acc.size = 0;
    acc.hist.fill(0);
  }
  for (const [name, c] of counters) {
    if (c.n === 0) continue;
    w.counters[name] = { n: c.n, sum: c.sum };
    c.n = 0;
    c.sum = 0;
  }
  for (const [name, g] of gauges) w.gauges[name] = { max: g.max, last: g.last };
  gauges.clear();
  resetEvents();
  windowStart = now;
  return w;
}

export function emptyWindow(t0 = 0, t1 = 0): MetricsWindow {
  return { t0, t1, timers: {}, counters: {}, gauges: {}, events: [], eventsDropped: 0 };
}

/** Combine two windows into a new one spanning both. Inputs are not modified. */
export function mergeWindows(a: MetricsWindow, b: MetricsWindow): MetricsWindow {
  return mergeInto(mergeInto(emptyWindow(), a), b);
}

/** Accumulate `src` into `target` (mutated and returned); `src` is not modified. */
export function mergeInto(target: MetricsWindow, src: MetricsWindow): MetricsWindow {
  if (src.t0 && (!target.t0 || src.t0 < target.t0)) target.t0 = src.t0;
  if (src.t1 > target.t1) target.t1 = src.t1;
  for (const [name, t] of Object.entries(src.timers)) {
    const cur = target.timers[name];
    target.timers[name] = cur ? mergeTimers(cur, t) : { ...t, h: t.h.slice() };
  }
  for (const [name, c] of Object.entries(src.counters)) {
    const cur = target.counters[name];
    target.counters[name] = cur ? { n: cur.n + c.n, sum: cur.sum + c.sum } : { n: c.n, sum: c.sum };
  }
  for (const [name, g] of Object.entries(src.gauges)) {
    const cur = target.gauges[name];
    target.gauges[name] = cur
      ? { max: Math.max(cur.max, g.max), last: g.last }
      : { max: g.max, last: g.last };
  }
  target.events.push(...src.events);
  target.eventsDropped += src.eventsDropped;
  return target;
}

export function mergeTimers(a: TimerStat, b: TimerStat): TimerStat {
  return {
    n: a.n + b.n,
    sum: a.sum + b.sum,
    max: Math.max(a.max, b.max),
    size: a.size + b.size,
    h: mergeHist(a.h, b.h),
  };
}

function mergeHist(a: readonly number[], b: readonly number[]): number[] {
  const counts = new Map<number, number>();
  for (const h of [a, b]) {
    for (let i = 0; i < h.length; i += 2) counts.set(h[i], (counts.get(h[i]) ?? 0) + h[i + 1]);
  }
  const out: number[] = [];
  for (const k of [...counts.keys()].sort((x, y) => x - y)) out.push(k, counts.get(k)!);
  return out;
}

function bucketOf(ms: number): number {
  if (!(ms > MIN_MS)) return 0;
  const i = Math.ceil(Math.log2(ms / MIN_MS) * BUCKETS_PER_OCTAVE);
  return i < BUCKETS ? i : BUCKETS - 1;
}

/** Upper bound (ms) of a histogram bucket. */
function bucketUpperMs(i: number): number {
  return MIN_MS * 2 ** (i / BUCKETS_PER_OCTAVE);
}

/** Quantile (0..1) of a timer: the geometric middle of its bucket (±10%), clamped to the observed max. */
export function quantile(t: TimerStat, q: number): number {
  if (t.n === 0) return 0;
  const target = Math.max(1, Math.ceil(q * t.n));
  let cum = 0;
  for (let i = 0; i < t.h.length; i += 2) {
    cum += t.h[i + 1];
    if (cum >= target) {
      const b = t.h[i];
      const mid = b === 0 ? MIN_MS : Math.sqrt(bucketUpperMs(b - 1) * bucketUpperMs(b));
      return Math.min(mid, t.max);
    }
  }
  return t.max;
}

/**
 * Cached `${prefix}.${label(i)}` names for small integer keys (packet types), so hot
 * paths don't build a metric-name string per call.
 */
export function metricNames(prefix: string, label: (i: number) => string): (i: number) => string {
  const cache: string[] = [];
  return (i: number): string => cache[i] ?? (cache[i] = `${prefix}.${label(i)}`);
}

/** Same as {@link metricNames} for string keys (IPC channels). */
export function metricNamesByKey(prefix: string): (key: string) => string {
  const cache = new Map<string, string>();
  return (key: string): string => {
    let name = cache.get(key);
    if (name === undefined) {
      name = `${prefix}.${key}`;
      cache.set(key, name);
    }
    return name;
  };
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}
