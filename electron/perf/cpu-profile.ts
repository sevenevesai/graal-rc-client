import type { Capture } from './capture';
import { STALL_MS } from './capture';

/**
 * Attribution of main-thread stalls to functions, from a V8 CPU profile recorded next to
 * a capture (`<capture>.cpuprofile`, also loadable in Chrome DevTools → Performance).
 * Sample times are mapped onto capture windows through the header note
 * `cpuProfileStartedAt` (epoch ms taken right before Profiler.start).
 */

export interface CpuProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
  children?: number[];
}

export interface CpuProfile {
  nodes: CpuProfileNode[];
  /** Microseconds on the profiler's monotonic clock. */
  startTime: number;
  endTime: number;
  samples: number[];
  timeDeltas: number[];
}

export interface HotFrame {
  name: string;
  location: string;
  selfMs: number;
  /** Callers of the heaviest node for this frame, innermost first. */
  stack: string[];
}

/** Profiler pseudo-frames that are not work: an idle loop shows up as these. */
const NOT_WORK = new Set(['(idle)', '(program)', '(root)']);
const STACK_DEPTH = 8;

/** Functions with the most self time between two epoch timestamps. */
export function hotFramesBetween(
  profile: CpuProfile,
  profileStartedAt: number,
  fromMs: number,
  toMs: number,
  top: number,
): HotFrame[] {
  const byId = new Map<number, CpuProfileNode>();
  const parent = new Map<number, number>();
  for (const n of profile.nodes) {
    byId.set(n.id, n);
    for (const c of n.children ?? []) parent.set(c, n.id);
  }

  const selfUsByNode = new Map<number, number>();
  let t = profile.startTime;
  for (let i = 0; i < profile.samples.length; i++) {
    t += profile.timeDeltas[i] ?? 0;
    const at = profileStartedAt + (t - profile.startTime) / 1000;
    if (at < fromMs || at > toMs) continue;
    // A sample stands for the time until the next one.
    const dur = profile.timeDeltas[i + 1] ?? 0;
    selfUsByNode.set(profile.samples[i], (selfUsByNode.get(profile.samples[i]) ?? 0) + dur);
  }

  const byFrame = new Map<
    string,
    { name: string; location: string; selfUs: number; heaviest: number; heaviestUs: number }
  >();
  for (const [id, us] of selfUsByNode) {
    const node = byId.get(id);
    if (!node || NOT_WORK.has(node.callFrame.functionName)) continue;
    const name = node.callFrame.functionName || '(anonymous)';
    const location = formatLocation(node);
    const key = `${name}@${location}`;
    const cur = byFrame.get(key) ?? { name, location, selfUs: 0, heaviest: id, heaviestUs: 0 };
    cur.selfUs += us;
    if (us > cur.heaviestUs) {
      cur.heaviest = id;
      cur.heaviestUs = us;
    }
    byFrame.set(key, cur);
  }

  return [...byFrame.values()]
    .sort((a, b) => b.selfUs - a.selfUs)
    .slice(0, top)
    .map((f) => ({
      name: f.name,
      location: f.location,
      selfMs: f.selfUs / 1000,
      stack: callers(f.heaviest, byId, parent),
    }));
}

function callers(
  id: number,
  byId: Map<number, CpuProfileNode>,
  parent: Map<number, number>,
): string[] {
  const out: string[] = [];
  let cur = parent.get(id);
  while (cur !== undefined && out.length < STACK_DEPTH) {
    const node = byId.get(cur);
    if (!node || node.callFrame.functionName === '(root)') break;
    out.push(`${node.callFrame.functionName || '(anonymous)'} ${formatLocation(node)}`);
    cur = parent.get(cur);
  }
  return out;
}

function formatLocation(node: CpuProfileNode): string {
  const url = node.callFrame.url;
  if (!url) return '';
  const parts = url.replace(/\\/g, '/').split('/');
  return `${parts.slice(-2).join('/')}:${node.callFrame.lineNumber + 1}`;
}

/** Markdown section: for each stall window, the functions that ran during it. */
export function formatStallAttribution(
  capture: Capture,
  profile: CpuProfile,
  top: number,
): string[] {
  const startedAt = Number(capture.header.notes?.cpuProfileStartedAt);
  if (!Number.isFinite(startedAt))
    return [
      '## Stall attribution',
      '',
      'Capture header has no cpuProfileStartedAt; cannot align the profile.',
    ];
  const stalls = capture.windows
    .filter((w) => w.loop.delayMax >= STALL_MS)
    .sort((a, b) => b.loop.delayMax - a.loop.delayMax)
    .slice(0, top);
  const rows = ['## Stall attribution (main-process CPU profile)', ''];
  if (!stalls.length) return [...rows, `No window reached ${STALL_MS} ms of loop delay.`];
  for (const w of stalls) {
    const at = ((w.main.t0 - capture.header.startedAt) / 1000).toFixed(1);
    const frames = hotFramesBetween(profile, startedAt, w.main.t0, w.main.t1, 5);
    rows.push(`**${at} s: loop late by ${w.loop.delayMax.toFixed(0)} ms**`, '');
    if (!frames.length) {
      rows.push('No JavaScript samples in this window (native work, or outside the profile).', '');
      continue;
    }
    rows.push('| self ms | function | location |', '|---:|---|---|');
    for (const f of frames) rows.push(`| ${f.selfMs.toFixed(1)} | ${f.name} | ${f.location} |`);
    if (frames[0].stack.length) rows.push('', `Called from: ${frames[0].stack.join(' ← ')}`);
    rows.push('');
  }
  return rows;
}
