import {
  monitorEventLoopDelay,
  performance,
  type EventLoopUtilization,
  type ELDHistogram,
} from 'node:perf_hooks';

/** Main-thread health for one sampling window (Node event loop). */
export interface LoopStats {
  /**
   * Event-loop utilization 0..1 (fraction of the window the thread was busy), or null
   * where Node can't measure it: Electron's main process drives the loop itself and
   * reports loopStart = -1, so ELU would read a constant 0.
   */
  elu: number | null;
  /** Timer-wakeup delay percentiles in ms: how late the loop got to queued work. */
  delayP50: number;
  delayP99: number;
  delayMax: number;
  /** Process CPU (all threads) as percent of one core over the window. */
  cpuPct: number;
  heapMb: number;
  rssMb: number;
}

const NS_PER_MS = 1e6;
const MB = 1024 * 1024;
/** Monitor timer period. Raw samples include it (an idle loop reads ~10 ms), so it is subtracted. */
const RESOLUTION_MS = 10;

/**
 * Samples event-loop delay/utilization and process CPU between {@link take} calls.
 * The delay monitor runs its own 10 ms libuv timer, so it only runs between
 * start() and stop().
 */
export class LoopSampler {
  private histogram: ELDHistogram | null = null;
  private lastElu: EventLoopUtilization | null = null;
  private lastCpu: NodeJS.CpuUsage | null = null;
  private lastAt = 0;

  start(): void {
    if (this.histogram) return;
    this.histogram = monitorEventLoopDelay({ resolution: RESOLUTION_MS });
    this.histogram.enable();
    this.lastElu = performance.eventLoopUtilization();
    this.lastCpu = process.cpuUsage();
    this.lastAt = performance.now();
  }

  stop(): void {
    this.histogram?.disable();
    this.histogram = null;
  }

  take(): LoopStats {
    const h = this.histogram;
    const elu = performance.eventLoopUtilization(this.lastElu ?? undefined);
    this.lastElu = performance.eventLoopUtilization();
    const cpu = process.cpuUsage(this.lastCpu ?? undefined);
    this.lastCpu = process.cpuUsage();
    const now = performance.now();
    const wallMs = Math.max(1, now - this.lastAt);
    this.lastAt = now;
    const mem = process.memoryUsage();

    const hasSamples = h !== null && h.count > 0;
    const stats: LoopStats = {
      elu: performance.nodeTiming.loopStart >= 0 ? round(elu.utilization, 4) : null,
      delayP50: hasSamples ? lateness(h.percentile(50)) : 0,
      delayP99: hasSamples ? lateness(h.percentile(99)) : 0,
      delayMax: hasSamples ? lateness(h.max) : 0,
      cpuPct: round(((cpu.user + cpu.system) / 1000 / wallMs) * 100),
      heapMb: round(mem.heapUsed / MB),
      rssMb: round(mem.rss / MB),
    };
    h?.reset();
    return stats;
  }
}

function lateness(ns: number): number {
  return round(Math.max(0, ns / NS_PER_MS - RESOLUTION_MS));
}

function round(x: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
