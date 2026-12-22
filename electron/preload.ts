import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  metricNamesByKey,
  perfEnd,
  perfNow,
  setPerfEnabled,
  takeWindow,
} from '../shared/perf/metrics';

// The preload has its own JS world and so its own metrics registry. The renderer collector
// (src/lib/perf.ts) drains it through `perfTake` and ships both to the main process.
const invokeMetric = metricNamesByKey('ipc.invoke');
const listenerMetric = metricNamesByKey('ipc.on');

ipcRenderer.on('perf-state', (_event, state: { enabled?: boolean } | undefined) =>
  setPerfEnabled(Boolean(state?.enabled)),
);
ipcRenderer
  .invoke('perf-get-state')
  .then((result: { data?: { enabled?: boolean } } | undefined) =>
    setPerfEnabled(Boolean(result?.data?.enabled)),
  )
  .catch((error: unknown) =>
    console.warn('[Perf] Could not read metrics state; staying off until main pushes it:', error),
  );

contextBridge.exposeInMainWorld('ipcRenderer', {
  /** Returns a function that removes the listener. */
  on(channel: string, listener: (event: IpcRendererEvent, ...args: unknown[]) => void) {
    const metric = listenerMetric(channel);
    const subscription = (event: IpcRendererEvent, ...args: unknown[]) => {
      const startedAt = perfNow();
      listener(event, ...args);
      perfEnd(metric, startedAt);
    };
    ipcRenderer.on(channel, subscription);
    return () => {
      ipcRenderer.removeListener(channel, subscription);
    };
  },
  off(channel: string, ...args: unknown[]) {
    return ipcRenderer.off(channel, ...(args as [never]));
  },
  send(channel: string, ...args: unknown[]) {
    return ipcRenderer.send(channel, ...args);
  },
  invoke(channel: string, ...args: unknown[]) {
    const startedAt = perfNow();
    const result = ipcRenderer.invoke(channel, ...args);
    // A zero start time means metrics are off; skip the extra promise.
    if (startedAt === 0) return result;
    const metric = invokeMetric(channel);
    return result.finally(() => perfEnd(metric, startedAt));
  },
  perfTake() {
    return takeWindow();
  },
});
