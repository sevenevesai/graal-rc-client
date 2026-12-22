import { useEffect, useState, type ProfilerOnRenderCallback } from 'react';
import {
  mergeInto,
  perfEnabled,
  perfRecord,
  setPerfEnabled,
  takeWindow,
} from '../../shared/perf/metrics';
import type { PerfState } from '../../shared/perf/state';
import { invoke, onEvent, send } from './ipc';

/**
 * Renderer side of performance measurement. While main reports metrics as enabled,
 * this records long tasks, slow input (event → next paint) and React commit times,
 * merges in the preload's IPC timings, and ships one window per second to main.
 */

const SHIP_MS = 1000;
let shipTimer: ReturnType<typeof setInterval> | null = null;
let observers: PerformanceObserver[] = [];
let started = false;

export function startPerfCollector(): void {
  if (started) return;
  started = true;
  onEvent('perf-state', (state) => apply(Boolean(state.enabled)));
  invoke('perf-get-state')
    .then((result) => apply(result.success && result.data.enabled))
    .catch((error: unknown) => console.warn('[Perf] Could not read metrics state:', error));
}

function apply(on: boolean): void {
  if (on === perfEnabled()) return;
  setPerfEnabled(on);
  if (on) {
    observers = [
      observe('longtask', {}, (e) => perfRecord('longtask', e.duration)),
      // Event Timing only reports interactions slower than durationThreshold (min 16 ms).
      observe('event', { durationThreshold: 16 }, (e) => perfRecord(`input.${e.name}`, e.duration)),
    ].filter((o): o is PerformanceObserver => o !== null);
    shipTimer = setInterval(ship, SHIP_MS);
  } else {
    for (const o of observers) o.disconnect();
    observers = [];
    if (shipTimer) clearInterval(shipTimer);
    shipTimer = null;
  }
}

function observe(
  type: string,
  extra: { durationThreshold?: number },
  onEntry: (e: PerformanceEntry) => void,
): PerformanceObserver | null {
  try {
    const o = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) onEntry(e);
    });
    o.observe({ type, buffered: false, ...extra } as PerformanceObserverInit);
    return o;
  } catch (err) {
    console.warn(`[Perf] PerformanceObserver type '${type}' unavailable:`, err);
    return null;
  }
}

function ship(): void {
  const w = takeWindow();
  const preload = window.ipcRenderer.perfTake?.();
  if (preload) mergeInto(w, preload);
  send('perf-renderer-window', w);
}

/**
 * React <Profiler> callback. Profiler data exists in dev builds, and in production only
 * when built with GRAAL_PERF_BUILD=1 (react-dom profiling alias in vite.config.ts).
 */
export const onRenderProfile: ProfilerOnRenderCallback = (id, phase, actualDuration) => {
  perfRecord(`react.${id}.${phase === 'mount' ? 'mount' : 'update'}`, actualDuration);
};

/** Live perf state from main (enabled flag, active recording). */
export function usePerfState(): PerfState | null {
  const [state, setState] = useState<PerfState | null>(null);
  useEffect(() => {
    let mounted = true;
    const off = onEvent('perf-state', (next) => {
      if (mounted) setState(next);
    });
    invoke('perf-get-state')
      .then((result) => {
        if (mounted && result.success) setState(result.data);
      })
      .catch((error: unknown) => console.warn('[Perf] Could not read metrics state:', error));
    return () => {
      mounted = false;
      off();
    };
  }, []);
  return state;
}
